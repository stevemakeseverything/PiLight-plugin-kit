//! The heavy part of a PiLight plugin, in Rust.
//!
//! ```ignore
//! fn total(points: Vec<f64>, scale: f64) -> Result<f64, String> { Ok(points.iter().sum::<f64>() * scale) }
//! pilight_plugin::export!(total(points: Vec<f64>, scale: f64));
//! ```
//!
//! The plugin's JavaScript then has `pilight.wasm.total(new Float64Array([1, 2]), 3)`. Build it as a `cdylib` for
//! `wasm32-unknown-unknown`, put the `.wasm` file in the package and name it in plugin.json: `"wasm": "total.wasm"`.
//!
//! In and out: `String`, `Vec<u8>` (bytes), `Vec<f64>` (a `Float64Array`), `f64` and `bool`. Anything else the
//! JavaScript gives arrives as JSON in a `String`; give back [`Json`] for the opposite. A function can also give a
//! `Result` of those: its error reaches the JavaScript as an exception. A panic does too, and the next call starts afresh.

use std::alloc::{alloc, dealloc, Layout};

const BYTES: u32 = 0;
const TEXT: u32 = 1;
const JSON: u32 = 2;
const NUMBERS: u32 = 3;
const ERROR: u32 = 4;
const NUMBER: u32 = 5;

/// A value as JSON text, to give back: the JavaScript gets the value itself.
pub struct Json(pub String);

/// What a function can take.
pub trait Take: Sized {
    fn take(kind: u32, data: &[u8]) -> Result<Self, String>;
}
fn numbers(data: &[u8]) -> Vec<f64> {
    data.chunks_exact(8).map(|c| f64::from_le_bytes(c.try_into().unwrap())).collect()
}
impl Take for String {
    fn take(kind: u32, data: &[u8]) -> Result<Self, String> {
        if kind != TEXT && kind != JSON {
            return Err("should be a text, or something to send as JSON".into());
        }
        String::from_utf8(data.to_vec()).map_err(|_| "isn't proper text".into())
    }
}
impl Take for Vec<u8> {
    fn take(kind: u32, data: &[u8]) -> Result<Self, String> {
        if kind == BYTES { Ok(data.to_vec()) } else { Err("should be bytes (a Uint8Array)".into()) }
    }
}
impl Take for Vec<f64> {
    fn take(kind: u32, data: &[u8]) -> Result<Self, String> {
        if kind == NUMBERS { Ok(numbers(data)) } else { Err("should be a Float64Array".into()) }
    }
}
impl Take for f64 {
    fn take(kind: u32, data: &[u8]) -> Result<Self, String> {
        if kind == NUMBER { Ok(numbers(data)[0]) } else { Err("should be a number".into()) }
    }
}
impl Take for bool {
    fn take(kind: u32, data: &[u8]) -> Result<Self, String> {
        match (kind, data) {
            (JSON, b"true") => Ok(true),
            (JSON, b"false") => Ok(false),
            _ => Err("should be true or false".into()),
        }
    }
}

/// What a function can give back.
pub trait Give {
    fn give(self) -> (u32, Vec<u8>);
}
impl Give for () {
    fn give(self) -> (u32, Vec<u8>) { (JSON, b"null".to_vec()) }
}
impl Give for String {
    fn give(self) -> (u32, Vec<u8>) { (TEXT, self.into_bytes()) }
}
impl Give for Json {
    fn give(self) -> (u32, Vec<u8>) { (JSON, self.0.into_bytes()) }
}
impl Give for Vec<u8> {
    fn give(self) -> (u32, Vec<u8>) { (BYTES, self) }
}
impl Give for Vec<f64> {
    fn give(self) -> (u32, Vec<u8>) { (NUMBERS, self.iter().flat_map(|v| v.to_le_bytes()).collect()) }
}
impl Give for f64 {
    fn give(self) -> (u32, Vec<u8>) { (NUMBER, self.to_le_bytes().to_vec()) }
}
impl Give for bool {
    fn give(self) -> (u32, Vec<u8>) { (JSON, self.to_string().into_bytes()) }
}
impl<T: Give, E: std::fmt::Display> Give for Result<T, E> {
    fn give(self) -> (u32, Vec<u8>) {
        match self {
            Ok(v) => v.give(),
            Err(e) => (ERROR, e.to_string().into_bytes()),
        }
    }
}

#[cfg(target_arch = "wasm32")]
#[link(wasm_import_module = "pilight")]
extern "C" {
    #[link_name = "log"]
    fn host_log(kind: u32, at: *const u8, len: usize);
}
#[cfg(not(target_arch = "wasm32"))]
unsafe fn host_log(_: u32, at: *const u8, len: usize) {
    println!("{}", String::from_utf8_lossy(std::slice::from_raw_parts(at, len)));
}

/// Write a line in the plugin's log (Tools ▸ Plugins ▸ Show Details).
pub fn log(text: &str) {
    unsafe { host_log(0, text.as_ptr(), text.len()) }
}

// ---- what PiLight calls; `export!` uses these

#[doc(hidden)]
#[no_mangle]
pub extern "C" fn pilight_alloc(len: usize) -> *mut u8 {
    unsafe { alloc(Layout::from_size_align(len.max(8), 8).unwrap()) }
}
/// # Safety
/// `at` came from `pilight_alloc(len)`.
#[doc(hidden)]
#[no_mangle]
pub unsafe extern "C" fn pilight_free(at: *mut u8, len: usize) {
    dealloc(at, Layout::from_size_align(len.max(8), 8).unwrap())
}

/// The values of one call, in order.
#[doc(hidden)]
pub struct Args { data: Vec<u8>, at: usize, left: u32, n: u32 }
impl Args {
    fn u32(&mut self) -> u32 {
        let v = u32::from_le_bytes(self.data[self.at..self.at + 4].try_into().unwrap());
        self.at += 4;
        v
    }
    pub fn next<T: Take>(&mut self, name: &str) -> Result<T, String> {
        if self.left == 0 {
            return Err(format!("{name} is missing"));
        }
        self.left -= 1;
        self.n += 1;
        let (kind, len) = (self.u32(), self.u32() as usize);
        let from = self.at;
        self.at += (len + 7) & !7;
        T::take(kind, &self.data[from..from + len]).map_err(|e| format!("{name} {e}"))
    }
}

/// # Safety
/// `at` and `len` are what PiLight filled in after `pilight_alloc(len)`.
#[doc(hidden)]
pub unsafe fn run(at: *mut u8, len: usize, f: impl FnOnce(&mut Args) -> Result<(u32, Vec<u8>), String>) -> *mut u8 {
    static HOOK: std::sync::Once = std::sync::Once::new();
    HOOK.call_once(|| {
        std::panic::set_hook(Box::new(|info| {
            let why = info.payload().downcast_ref::<&str>().map(|s| s.to_string()).or_else(|| info.payload().downcast_ref::<String>().cloned()).unwrap_or_else(|| "panicked".into());
            let why = match info.location() {
                Some(l) => format!("{why} ({}:{})", l.file().rsplit('/').next().unwrap_or(""), l.line()),
                None => why,
            };
            unsafe { host_log(2, why.as_ptr(), why.len()) }
        }));
    });
    let data = std::slice::from_raw_parts(at, len).to_vec();
    pilight_free(at, len);
    let mut args = Args { data, at: 0, left: 0, n: 0 };
    args.left = args.u32();
    args.u32();
    let (kind, back) = f(&mut args).unwrap_or_else(|e| (ERROR, e.into_bytes()));
    let out = pilight_alloc(8 + back.len());
    (out as *mut u32).write(kind);
    (out as *mut u32).add(1).write(back.len() as u32);
    std::ptr::copy_nonoverlapping(back.as_ptr(), out.add(8), back.len());
    out
}

/// Make functions the plugin's JavaScript can call: `export!(name(a: f64, b: String), other(c: Vec<f64>));`
#[macro_export]
macro_rules! export {
    ($($name:ident($($arg:ident: $type:ty),* $(,)?)),+ $(,)?) => { $(
        const _: () = {
            #[export_name = concat!("pilight_fn_", stringify!($name))]
            unsafe extern "C" fn call(at: *mut u8, len: usize) -> *mut u8 {
                $crate::run(at, len, |_args| {
                    $(let $arg = _args.next::<$type>(stringify!($arg))?;)*
                    Ok($crate::Give::give($name($($arg),*)))
                })
            }
        };
    )+ };
}

#[cfg(test)]
mod tests {
    fn join(a: String, b: f64, c: Vec<f64>, d: bool) -> Result<String, String> {
        if d { Ok(format!("{a} {b} {c:?}")) } else { Err("No".into()) }
    }
    crate::export!(join(a: String, b: f64, c: Vec<f64>, d: bool));

    #[test]
    fn values_go_in_and_out() {
        let mut v: Vec<u8> = Vec::new();
        let mut put = |kind: u32, d: &[u8]| { v.extend(kind.to_le_bytes()); v.extend((d.len() as u32).to_le_bytes()); v.extend(d); while v.len() % 8 != 0 { v.push(0) } };
        put(1, "é!".as_bytes()); put(5, &2f64.to_le_bytes()); put(3, &7f64.to_le_bytes()); put(2, b"true");
        let mut all = vec![4u8, 0, 0, 0, 0, 0, 0, 0];
        all.extend(v);
        unsafe {
            let at = super::pilight_alloc(all.len());
            std::ptr::copy_nonoverlapping(all.as_ptr(), at, all.len());
            let out = super::run(at, all.len(), |a| Ok(super::Give::give(join(a.next("a")?, a.next("b")?, a.next("c")?, a.next("d")?))));
            let len = *(out as *const u32).add(1) as usize;
            assert_eq!(*(out as *const u32), 1);
            assert_eq!(std::slice::from_raw_parts(out.add(8), len), "é! 2 [7.0]".as_bytes());
            super::pilight_free(out, 8 + len);
        }
    }
}

//! The heavy part of Voronoi Panel: scatter points, even them out, and make a cell round each.

type P = [f64; 2];

struct Dice(u64);
impl Dice {
    fn roll(&mut self) -> f64 {
        self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        (self.0 >> 11) as f64 / (1u64 << 53) as f64
    }
}

/// Points sorted into squares, so a point's neighbors are found quickly
struct Squares { size: f64, across: usize, down: usize, start: Vec<u32>, of: Vec<u32> }
impl Squares {
    fn new(points: &[P], w: f64, h: f64) -> Self {
        let size = (w * h / points.len() as f64 * 2.0).sqrt();
        let (across, down) = ((w / size) as usize + 1, (h / size) as usize + 1);
        let square = |p: &P| (p[1] / size) as usize * across + (p[0] / size) as usize;
        let mut start = vec![0u32; across * down + 1];
        points.iter().for_each(|p| start[square(p) + 1] += 1);
        for i in 0..across * down { start[i + 1] += start[i]; }
        let mut next = start.clone();
        let mut of = vec![0; points.len()];
        for (i, p) in points.iter().enumerate() {
            let s = square(p);
            of[next[s] as usize] = i as u32;
            next[s] += 1;
        }
        Squares { size, across, down, start, of }
    }
}

/// Cut away the part of `cell` nearer to `to` than to `from`; `gap`: and that much more
fn cut(cell: &mut Vec<P>, spare: &mut Vec<P>, from: P, to: P, gap: f64) {
    let (dx, dy) = (to[0] - from[0], to[1] - from[1]);
    let long = dx.hypot(dy);
    if long < 1e-9 { return; }
    let (nx, ny) = (dx / long, dy / long);
    let far = nx * (from[0] + to[0]) / 2.0 + ny * (from[1] + to[1]) / 2.0 - gap;
    let side = |p: &P| nx * p[0] + ny * p[1] - far;
    if cell.iter().all(|p| side(p) <= 0.0) { return; }
    spare.clear();
    for i in 0..cell.len() {
        let (a, b) = (cell[i], cell[(i + 1) % cell.len()]);
        let (sa, sb) = (side(&a), side(&b));
        if sa <= 0.0 { spare.push(a); }
        if (sa < 0.0) != (sb < 0.0) && sa != sb {
            let t = sa / (sa - sb);
            if t > 0.0 && t < 1.0 { spare.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
        }
    }
    std::mem::swap(cell, spare);
}

/// The cell round point `i`, within the panel, with `gap` left at each side
fn cell(i: usize, points: &[P], sq: &Squares, w: f64, h: f64, gap: f64, out: &mut Vec<P>, spare: &mut Vec<P>) {
    let c = points[i];
    out.clear();
    out.extend([[gap, gap], [w - gap, gap], [w - gap, h - gap], [gap, h - gap]]);
    let (cx, cy) = ((c[0] / sq.size) as isize, (c[1] / sq.size) as isize);
    for ring in 0..sq.across.max(sq.down) as isize {
        // everything further out is too far to matter
        let reach = out.iter().map(|p| (p[0] - c[0]).hypot(p[1] - c[1])).fold(0.0, f64::max);
        if (ring - 1) as f64 * sq.size > 2.0 * (reach + gap) || out.is_empty() { break; }
        for y in cy - ring..=cy + ring {
            for x in cx - ring..=cx + ring {
                if (y - cy).abs().max((x - cx).abs()) != ring || x < 0 || y < 0 || x >= sq.across as isize || y >= sq.down as isize { continue; }
                let s = y as usize * sq.across + x as usize;
                for &j in &sq.of[sq.start[s] as usize..sq.start[s + 1] as usize] {
                    if j as usize != i { cut(out, spare, c, points[j as usize], gap); }
                }
            }
        }
    }
}

fn area(c: &[P]) -> (f64, P) {
    let (mut a, mut x, mut y) = (0.0, 0.0, 0.0);
    for i in 0..c.len() {
        let (p, q) = (c[i], c[(i + 1) % c.len()]);
        let k = p[0] * q[1] - q[0] * p[1];
        a += k;
        x += (p[0] + q[0]) * k;
        y += (p[1] + q[1]) * k;
    }
    (a / 2.0, [x / (3.0 * a), y / (3.0 * a)])
}

/// The holes of a panel w × h mm with its corner at x, y: one path each. `rounds`: how many times the points are evened out.
/// `round`: how much of each corner is rounded, 0 to 1.
#[allow(clippy::too_many_arguments)]
pub fn cells(x: f64, y: f64, w: f64, h: f64, count: f64, rounds: f64, wall: f64, round: f64, pattern: f64) -> Result<String, String> {
    let n = count as usize;
    if !(1.0..=5000.0).contains(&w) || !(1.0..=5000.0).contains(&h) || !(2..=20000).contains(&n) {
        return Err("That size or number of cells can't be made.".into());
    }
    let mut dice = Dice(pattern as u64 * 7919 + 1);
    let mut points: Vec<P> = (0..n).map(|_| [dice.roll() * w, dice.roll() * h]).collect();
    let (mut c, mut spare) = (Vec::new(), Vec::new());
    for _ in 0..rounds as usize {
        let sq = Squares::new(&points, w, h);
        let next = (0..n).map(|i| {
            cell(i, &points, &sq, w, h, 0.0, &mut c, &mut spare);
            let (a, m) = area(&c);
            if a > 1e-9 { [m[0].clamp(0.0, w), m[1].clamp(0.0, h)] } else { points[i] }
        }).collect();
        points = next;
    }
    let sq = Squares::new(&points, w, h);
    let mut out = String::new();
    use std::fmt::Write;
    for i in 0..n {
        cell(i, &points, &sq, w, h, wall / 2.0, &mut c, &mut spare);
        // corners that are as good as one
        c.dedup_by(|a, b| (a[0] - b[0]).hypot(a[1] - b[1]) < 0.02);
        // too small to be worth a cut
        if c.len() < 3 || area(&c).0 < 0.25 { continue; }
        let m = |a: P, b: P, t: f64| [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        let k = round.clamp(0.0, 1.0) / 2.0;
        for j in 0..c.len() {
            let (a, b, d) = (c[(j + c.len() - 1) % c.len()], c[j], c[(j + 1) % c.len()]);
            let (p, q) = (m(b, a, k), m(b, d, k));
            let _ = write!(out, "{}{:.2} {:.2}", if j == 0 { "M" } else { "L" }, x + p[0], y + p[1]);
            if k > 0.0 { let _ = write!(out, "Q{:.2} {:.2} {:.2} {:.2}", x + b[0], y + b[1], x + q[0], y + q[1]); }
        }
        out.push_str("Z\n");
    }
    Ok(out)
}
pilight_plugin::export!(cells(x: f64, y: f64, w: f64, h: f64, count: f64, rounds: f64, wall: f64, round: f64, pattern: f64));

#[cfg(test)]
mod tests {
    #[test]
    fn the_cells_fill_the_panel() {
        // no walls and sharp corners: together they're the whole panel
        let d = super::cells(0.0, 0.0, 200.0, 100.0, 300.0, 5.0, 0.0, 0.0, 3.0).unwrap();
        let total: f64 = d.lines().map(|l| {
            let p: Vec<super::P> = l[1..l.len() - 1].split('L').map(|q| { let (x, y) = q.split_once(' ').unwrap(); [x.parse().unwrap(), y.parse().unwrap()] }).collect();
            super::area(&p).0
        }).sum();
        assert_eq!(d.lines().count(), 300);
        assert!((total - 20000.0).abs() < 20.0, "{total}");
    }
}

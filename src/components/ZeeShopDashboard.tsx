// Rekonstruksi vektor dashboard "Zee shop" (E-commerce Dashboard Design).
// Gambar raster sumbernya hanya 1024px sehingga blur saat kartu Archive
// lebar menampilkannya ~1800px. Komponen HTML/CSS/SVG ini tajam di semua
// ukuran; tipografi memakai cqw agar proporsinya mengikuti lebar kartu.
const MENU = ['Dashboard', 'Product', 'Payments', 'Revenue', 'Growth', 'Orders', 'Customers'];
const ORDERS: Array<[string, string, string, string]> = [
  ['iPhone 11 Pro Max', '64/256/512GB storage', '$150', '#3b3f6b'],
  ['Laptop HP Stream 14', 'Intel Celeron N4000, 8GB', '$250', '#7a4a8c'],
  ['Rolex GMT-Master II', 'Diameter case: 40mm', '$550', '#2e2e33'],
  ['KAOS OVERSIZE', 'MOTIF SAN ANDREASS', '$100', '#8c5a3b'],
  ['Sepatu Lari Pria', 'JOGJOW 500K - Navy/Kuning', '$110', '#b03a3a'],
];

export default function ZeeShopDashboard() {
  return (
    <span className="zee" role="img" aria-label="Zee shop e-commerce dashboard">
      <span className="zee__app">
        <span className="zee__side">
          <span className="zee__logo">Zee shop</span>
          {MENU.map((m, i) => (
            <span key={m} className={`zee__menu${i === 0 ? ' is-active' : ''}`}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></svg>
              {m}
            </span>
          ))}
          <span className="zee__goal">
            <b>Seat up a goal</b>
            <span className="zee__goal-art" aria-hidden="true">%</span>
            <span className="zee__goal-btn">Learn More</span>
          </span>
          <span className="zee__logout">Log out</span>
        </span>

        <span className="zee__main">
          <span className="zee__head">
            <span className="zee__head-title">Dashboard<small>Get all detailed analytics</small></span>
            <span className="zee__search">Search</span>
            <span className="zee__head-icons" aria-hidden="true">? ◔ ♡</span>
            <span className="zee__avatar" aria-hidden="true">R</span>
          </span>
          <span className="zee__report">Download Report ↓</span>

          <span className="zee__grid">
            <span className="zee__kpis">
              <span className="zee__kpi">
                <span className="zee__kpi-icon zee__kpi-icon--green">↗</span>
                <span>Total Revenue<b>$45,175.19</b><small>99+ Orders <em>+20.3%</em></small></span>
              </span>
              <span className="zee__kpi">
                <span className="zee__kpi-icon zee__kpi-icon--peach">▥</span>
                <span>Avg Growth Value<b>15.24%</b><small>Last Month <em>+5.2%</em></small></span>
              </span>
              <span className="zee__kpi">
                <span className="zee__kpi-icon zee__kpi-icon--violet">♟</span>
                <span>Customers<b>240,045</b><small>99+ Orders <em>+9.2%</em></small></span>
              </span>
            </span>

            <span className="zee__today">
              <b>Today Orders</b>
              {ORDERS.map(([name, sub, price, color]) => (
                <span key={name} className="zee__order">
                  <span className="zee__thumb" style={{ background: color }} aria-hidden="true" />
                  <span className="zee__order-name">{name}<small>{sub}</small></span>
                  <span className="zee__price">{price}</span>
                </span>
              ))}
              <span className="zee__today-btn" aria-hidden="true">⌄</span>
            </span>

            <span className="zee__chart">
              <b>Purchases by channels</b>
              <svg viewBox="0 0 640 210" preserveAspectRatio="none" aria-hidden="true">
                {[30, 80, 130, 180].map((y) => (
                  <line key={y} x1="0" x2="640" y1={y} y2={y} className="zee__gridline" />
                ))}
                <polyline className="zee__line zee__line--blue" points="0,150 60,110 120,140 180,80 240,120 300,70 360,130 420,90 480,60 540,100 640,40" />
                <polyline className="zee__line zee__line--green" points="0,170 60,140 120,165 180,120 240,150 300,110 360,160 420,120 480,140 540,90 640,70" />
                <polyline className="zee__line zee__line--orange" points="0,185 60,165 120,180 180,150 240,175 300,140 360,185 420,155 480,120 540,150 640,55" />
                <line x1="430" x2="430" y1="10" y2="200" className="zee__cursor-line" />
              </svg>
              <span className="zee__tooltip">Growth 182<br />Revenue 181<br />Customers 89</span>
              <span className="zee__months"><i>Jan</i><i>Feb</i><i>Mar</i><i>Apr</i><i>May</i><i>Jun</i><i>Jul</i><i>Aug</i><i>Sep</i><i>Oct</i><i>Nov</i><i>Dec</i></span>
              <span className="zee__legend"><i className="is-orange" />Growth <i className="is-green" />Revenue <i className="is-blue" />Customers</span>
            </span>

            <span className="zee__last">
              <b>Last Orders</b>
              <span className="zee__row zee__row--head"><i>ID</i><i>Name</i><i>Date</i><i>Tracking</i><i>Amount</i></span>
              <span className="zee__row"><i>#105</i><i>Jane Cooper</i><i>05/07/2024</i><i className="zee__pill zee__pill--pending">Pending</i><i>$150</i></span>
              <span className="zee__row"><i>#104</i><i>Wade Warren</i><i>12/03/2024</i><i className="zee__pill zee__pill--done">Complete</i><i>$250</i></span>
              <span className="zee__row"><i>#103</i><i>Brooklyn Simmons</i><i>25/02/2024</i><i className="zee__pill zee__pill--pending">Pending</i><i>$550</i></span>
            </span>

            <span className="zee__best">
              <b>Best Orders</b>
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle cx="60" cy="60" r="44" className="zee__donut-bg" />
                <circle cx="60" cy="60" r="44" className="zee__donut" />
              </svg>
              <span className="zee__donut-label">92%<small>260.000 Sales</small></span>
              <span className="zee__legend"><i className="is-orange" />Electronics <i className="is-peach" />Food <i className="is-cream" />Furniture</span>
            </span>
          </span>
        </span>
      </span>
    </span>
  );
}

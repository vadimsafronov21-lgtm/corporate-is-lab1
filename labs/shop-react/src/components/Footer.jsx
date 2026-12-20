export default function Footer({ shopName, year }) {
  return (
    <footer className="footer">
      <div className="container">
        <span>
          © {year} {shopName}
        </span>
        <span>Учебная витрина · React + Vite</span>
      </div>
    </footer>
  );
}

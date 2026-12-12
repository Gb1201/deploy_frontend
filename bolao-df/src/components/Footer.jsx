export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-stripes" aria-hidden="true" />
      <div className="container footer-inner">
        <div className="footer-brand">
          <img src="/logo.png" alt="DF FLA News" className="footer-logo" />
          <span>DF FLA <span className="text-red">NEWS</span></span>
        </div>
        <p className="footer-note">Gestão de palpites e bolão · Temporada 2027</p>
      </div>
      <div className="footer-year" aria-hidden="true">2027</div>
    </footer>
  );
}
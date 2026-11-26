import logo from "@/assets/avenue-logo.png.asset.json";

const logoUrl = new URL(logo.url, "https://avenuebarbers.lovable.app").href;

const Logo = ({ className = "" }: { className?: string }) => (
  <img src={logoUrl} alt="Avenue Barbers" width={580} height={240} className={`object-contain ${className}`} />
);

export default Logo;
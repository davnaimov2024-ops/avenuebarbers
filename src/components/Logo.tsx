import logo from "@/assets/avenue-logo.png.asset.json";

const Logo = ({ className = "" }: { className?: string }) => (
  <img src={logo.url} alt="Avenue Barbers" width={580} height={240} className={`object-contain ${className}`} />
);

export default Logo;
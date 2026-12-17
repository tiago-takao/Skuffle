
import logoFinal from '../assets/logo-final-skuffle.png';

export default function SkuffleLogo() {
  return (
    <div className="flex flex-col items-center gap-2">
      <img src={logoFinal} alt="Skuffle" className="w-[200px] h-auto object-contain" />
    </div>
  );
}

import logoFinal from '../assets/logo-final-skuffle.png';

export default function SkuffleLogo({ className = 'w-[220px] sm:w-[250px]' }: { className?: string }) {
  return (
    <div className="flex flex-col items-center justify-center">
      <img
        src={logoFinal}
        alt="Skuffle"
        className={`${className} h-auto object-contain select-none`}
      />
    </div>
  );
}

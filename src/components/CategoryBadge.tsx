import React from 'react';
import { CategoryKey, CAT_LABELS, CAT_COLORS } from '@/data/tricks';

interface CategoryBadgeProps {
  category: CategoryKey;
  size?: 'sm' | 'md' | 'lg';
  showDot?: boolean;
}

export const CategoryBadge: React.FC<CategoryBadgeProps> = ({
  category,
  size = 'md',
  showDot = true,
}) => {
  const color = CAT_COLORS[category] || CAT_COLORS.beginner;
  const label = CAT_LABELS[category] || category;

  const sizeClasses = {
    sm: 'text-[10px] px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-1 gap-1.5',
    lg: 'text-sm px-3 py-1.5 gap-2',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full font-bold uppercase tracking-wider border transition-all ${sizeClasses[size]} ${color.text} ${color.border} bg-surface2/60`}
      style={{
        boxShadow: `0 0 10px ${color.hex}20`,
      }}
    >
      {showDot && (
        <span
          className="w-1.5 h-1.5 rounded-full"
          style={{ backgroundColor: color.hex }}
        />
      )}
      <span>{label}</span>
    </span>
  );
};

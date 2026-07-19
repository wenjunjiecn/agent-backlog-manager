import React from 'react';
import { ChevronRight, Home } from 'lucide-react';

// ============================================================
// Breadcrumb - 面包屑导航
// ============================================================
export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
}

export const Breadcrumb: React.FC<BreadcrumbProps> = ({ items, className = '' }) => {
  if (items.length === 0) return null;
  return (
    <nav aria-label="Breadcrumb" className={`flex items-center gap-1.5 text-sm ${className}`}>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        const isHome = idx === 0;
        return (
          <React.Fragment key={idx}>
            <button
              onClick={item.onClick}
              disabled={isLast || !item.onClick}
              className={`inline-flex items-center gap-1 transition-colors ${
                isLast
                  ? 'text-slate-900 font-medium cursor-default'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {isHome && <Home size={14} />}
              <span>{item.label}</span>
            </button>
            {!isLast && (
              <ChevronRight size={14} className="text-slate-400 shrink-0" />
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};

export default Breadcrumb;

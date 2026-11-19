import { Code2, Shield, User } from 'lucide-react';
import { ROLE_BLUEPRINTS } from '../../data/platformData';
import { UserRole } from '../../types/platform';

interface RoleSelectorProps {
  selectedRole: UserRole;
  onChangeRole: (role: UserRole) => void;
  variant?: 'light' | 'dark';
}

const ROLE_OPTIONS: { id: UserRole; label: string; icon: typeof User }[] = [
  { id: 'customer', label: 'Customer', icon: User },
  { id: 'admin', label: 'Admin', icon: Shield },
  { id: 'developer', label: 'Developer', icon: Code2 },
];

export function RoleSelector({
  selectedRole,
  onChangeRole,
  variant = 'light',
}: RoleSelectorProps) {
  const activeBlueprint = ROLE_BLUEPRINTS[selectedRole];
  const isLight = variant === 'light';

  return (
    <div className="space-y-3">
      <div
        className={`grid grid-cols-3 gap-1.5 p-1 rounded-xl border ${
          isLight
            ? 'bg-slate-100 border-slate-200'
            : 'bg-white/[0.04] border-white/10'
        }`}
        role="radiogroup"
        aria-label="Select Role Context"
      >
        {ROLE_OPTIONS.map((option) => {
          const Icon = option.icon;
          const isSelected = selectedRole === option.id;

          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChangeRole(option.id)}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                isSelected
                  ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-sm'
                  : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>

      <div
        className={`rounded-xl px-4 py-3 border text-xs leading-relaxed ${
          isLight
            ? 'bg-slate-50 border-slate-200 text-slate-600'
            : 'bg-white/[0.03] border-white/10 text-slate-300'
        }`}
      >
        <p className={`font-semibold mb-0.5 ${isLight ? 'text-slate-900' : 'text-white'}`}>
          {activeBlueprint.title} · {activeBlueprint.subtitle}
        </p>
        <p>{activeBlueprint.primaryResponsibility}</p>
      </div>
    </div>
  );
}

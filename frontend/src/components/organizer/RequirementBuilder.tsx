import React from 'react';
import {
  REQUIREMENT_CATEGORIES,
  type RequirementCategory,
  type TenderRequirement,
} from '@/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Plus, Trash2, Copy, ClipboardList, IndianRupee } from 'lucide-react';

interface RequirementBuilderProps {
  requirements: TenderRequirement[];
  onChange: (next: TenderRequirement[]) => void;
}

const PRESET_TEMPLATES: Array<{ label: string; item: TenderRequirement }> = [
  {
    label: 'Turnkey Event Ops',
    item: {
      title: 'End-to-End Turnkey Event Production',
      serviceCategory: 'Full Event Management',
      specifications: 'Complete stage, audio-visuals, registration desk, hospitality, and on-ground show calling.',
      quantity: 1,
      unit: 'package',
      targetBudget: 250000,
      deliverablesRequired: ['Show Running Order', 'Crew & Supervisors', 'AV & Stage'],
      isMandatory: true,
    },
  },
  {
    label: 'Stage & AV',
    item: {
      title: 'Main Stage, LED Backdrop & Sound System',
      serviceCategory: 'Stage & AV',
      specifications: '20x12ft raised stage, P3 LED wall, dual line-array speakers, 4 cordless mics, and live tech engineer.',
      quantity: 1,
      unit: 'setup',
      targetBudget: 120000,
      deliverablesRequired: ['Rigging & Truss', 'Sound Check', 'Technician Standby'],
      isMandatory: true,
    },
  },
  {
    label: 'Catering & F&B',
    item: {
      title: 'All-Day Delegates Catering & Tea Service',
      serviceCategory: 'Catering & F&B',
      specifications: 'Welcome tea/coffee, hot buffet lunch (veg/non-veg counters), and evening snacks with service crew.',
      quantity: 200,
      unit: 'plates',
      targetBudget: 100000,
      deliverablesRequired: ['Buffet Counters', 'Chafing Dishes', 'Waste Cleanup'],
      isMandatory: false,
    },
  },
  {
    label: 'Security & Crowd',
    item: {
      title: 'Gate Check-in Barricading & Bouncers',
      serviceCategory: 'Security & Crowd Ops',
      specifications: 'Uniformed guards across entry gates, VIP perimeter, and emergency coordination.',
      quantity: 8,
      unit: 'guards',
      targetBudget: 25000,
      deliverablesRequired: ['Gate Screening', 'Queue Stanchions', 'Shift Roster'],
      isMandatory: false,
    },
  },
];

export const createEmptyRequirement = (): TenderRequirement => ({
  title: '',
  serviceCategory: 'Stage & AV',
  specifications: '',
  quantity: 1,
  unit: 'package',
  targetBudget: 0,
  deliverablesRequired: [],
  isMandatory: true,
});

export const RequirementBuilder: React.FC<RequirementBuilderProps> = ({
  requirements,
  onChange,
}) => {
  const updateAt = (index: number, patch: Partial<TenderRequirement>) => {
    const next = requirements.map((item, idx) => (idx === index ? { ...item, ...patch } : item));
    onChange(next);
  };

  const addPreset = (preset: TenderRequirement) => {
    onChange([...requirements, { ...preset, deliverablesRequired: [...(preset.deliverablesRequired || [])] }]);
  };

  const duplicateAt = (index: number) => {
    const src = requirements[index];
    if (!src) return;
    const copy: TenderRequirement = {
      ...src,
      title: `${src.title || 'Package'} (Copy)`,
      deliverablesRequired: [...(src.deliverablesRequired || [])],
    };
    const next = [...requirements];
    next.splice(index + 1, 0, copy);
    onChange(next);
  };

  const removeAt = (index: number) => {
    if (requirements.length <= 1) return;
    onChange(requirements.filter((_, idx) => idx !== index));
  };

  const totalTargetBudget = requirements.reduce((acc, r) => acc + (Number(r.targetBudget) || 0), 0);
  const mandatoryCount = requirements.filter((r) => r.isMandatory).length;

  return (
    <div className="space-y-4">
      {/* Header & Summary Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-cream-100 border border-cream-300">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-coral-500/15 text-coral-600 flex items-center justify-center shrink-0">
            <ClipboardList className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-extrabold text-navy-950 uppercase tracking-wider">
              Requirement Packages / Lots ({requirements.length})
            </h4>
            <p className="text-[11px] text-navy-600">
              {mandatoryCount} mandatory · Combined target ₹{totalTargetBudget.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="navy"
          size="sm"
          onClick={() => onChange([...requirements, createEmptyRequirement()])}
          leftIcon={<Plus className="w-3.5 h-3.5" />}
        >
          Add Package
        </Button>
      </div>

      {/* Quick Preset Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold text-navy-500 mr-1">Quick Add:</span>
        {PRESET_TEMPLATES.map((tpl) => (
          <button
            key={tpl.label}
            type="button"
            onClick={() => addPreset(tpl.item)}
            className="px-2.5 py-1 rounded-full bg-cream-50 border border-cream-300 hover:border-coral-400 text-[11px] font-semibold text-navy-800 hover:text-coral-600 transition-colors cursor-pointer"
          >
            + {tpl.label}
          </button>
        ))}
      </div>

      {/* Requirement Lot Cards */}
      <div className="space-y-4">
        {requirements.map((item, idx) => (
          <div
            key={idx}
            className="p-4 sm:p-5 rounded-2xl bg-cream-50 border border-cream-300 space-y-4 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-cream-200">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-navy-950 text-cream-50 text-[11px] font-black flex items-center justify-center">
                  {idx + 1}
                </span>
                <span className="text-xs font-extrabold text-navy-950">
                  {item.title.trim() || `Requirement Package #${idx + 1}`}
                </span>
                {item.isMandatory && (
                  <Badge variant="coral" size="sm">
                    Mandatory
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => duplicateAt(idx)}
                  title="Duplicate package"
                  className="p-1.5 rounded-lg border border-cream-300 text-navy-600 hover:bg-cream-200 transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                {requirements.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeAt(idx)}
                    title="Remove package"
                    className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-700">
                  Package Title <span className="text-coral-500">*</span>
                </label>
                <Input
                  placeholder="e.g. Main Stage, LED Wall & Audio"
                  value={item.title}
                  onChange={(e) => updateAt(idx, { title: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-700">
                  Service Category <span className="text-coral-500">*</span>
                </label>
                <select
                  value={item.serviceCategory}
                  onChange={(e) =>
                    updateAt(idx, { serviceCategory: e.target.value as RequirementCategory })
                  }
                  className="w-full text-xs sm:text-sm py-2.5 px-3 bg-cream-100 border border-cream-300 rounded-xl text-navy-950 focus:outline-none focus:border-coral-500"
                >
                  {REQUIREMENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-700">
                Detailed Specifications & SLAs <span className="text-coral-500">*</span>
              </label>
              <textarea
                rows={2}
                placeholder="Specify dimensions, equipment standards, menu expectations, headcount coverage, power/crew needs..."
                value={item.specifications}
                onChange={(e) => updateAt(idx, { specifications: e.target.value })}
                className="w-full text-xs sm:text-sm p-3 bg-cream-100 border border-cream-300 rounded-xl text-navy-950 placeholder-navy-400 focus:outline-none focus:border-coral-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-700">
                  Quantity
                </label>
                <Input
                  type="number"
                  min={1}
                  value={item.quantity}
                  onChange={(e) => updateAt(idx, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-700">
                  Unit
                </label>
                <Input
                  placeholder="package / plates / days"
                  value={item.unit}
                  onChange={(e) => updateAt(idx, { unit: e.target.value })}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-700">
                  Target Ceiling (₹)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={item.targetBudget ?? 0}
                  onChange={(e) => updateAt(idx, { targetBudget: Math.max(0, Number(e.target.value) || 0) })}
                  leftIcon={<IndianRupee className="w-3.5 h-3.5 text-emerald-600" />}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="sm:col-span-2 space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-700">
                  Key Deliverables (Comma Separated)
                </label>
                <Input
                  placeholder="e.g. Sound Check, On-site Crew, Breakdown Cleanup"
                  value={(item.deliverablesRequired || []).join(', ')}
                  onChange={(e) =>
                    updateAt(idx, {
                      deliverablesRequired: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                />
              </div>

              <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-cream-100 border border-cream-300 text-xs font-semibold text-navy-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.isMandatory}
                  onChange={(e) => updateAt(idx, { isMandatory: e.target.checked })}
                  className="w-4 h-4 rounded border-cream-300 text-coral-500 focus:ring-coral-500"
                />
                <span>Mandatory Lot</span>
              </label>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default RequirementBuilder;

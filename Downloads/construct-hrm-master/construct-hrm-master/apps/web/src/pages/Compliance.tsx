import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiClient } from '../lib/api-client';
import { Scale, Calculator } from 'lucide-react';

interface WageSimulationResult {
  grossWage: number;
  totalAllowances: number;
  isFiftyPercentRuleApplied: boolean;
  statutoryWageBase: number;
  fiftyPercentAdjustmentAmount: number;
  epf?: {
    employeeContribution: number;
    employerContribution: number;
  };
  overtime?: {
    hourlyRateOvertime: number;
    multiplier: number;
    hourlyRateNormal: number;
  };
}

export function Compliance() {
  const [basicWage, setBasicWage] = useState('12000');
  const [hra, setHra] = useState('6000');
  const [siteAllowance, setSiteAllowance] = useState('8000');
  const [specialAllowance, setSpecialAllowance] = useState('4000');

  // Query versioned statutory rules
  const { data: statutoryRules = [], isLoading: isLoadingRules } = useQuery<any[]>({
    queryKey: ['statutory-rules'],
    queryFn: () => apiClient('/compliance/statutory-rules'),
  });

  // Calculate dynamic statutory wages mutation
  const wageMutation = useMutation<WageSimulationResult, any, any>({
    mutationFn: (data: any) =>
      apiClient('/compliance/statutory-wages', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  });

  const handleSimulate = (e: React.FormEvent) => {
    e.preventDefault();
    wageMutation.mutate({
      basicWage: parseFloat(basicWage) || 0,
      hra: parseFloat(hra) || 0,
      siteAllowance: parseFloat(siteAllowance) || 0,
      specialAllowance: parseFloat(specialAllowance) || 0,
    });
  };

  const simulationResult = wageMutation.data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-600 mb-1">
            <Scale size={14} />
            India Four Labour Codes Framework (Effective 21 Nov 2025)
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Statutory Rules & Compliance Engine
          </h1>
          <p className="text-sm text-slate-500">
            Configurable, versioned rules engine for Wages, Social Security, OSH&WC, and Industrial Relations
          </p>
        </div>
      </div>

      {/* 4 Labour Codes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider">Code 1</span>
            <span className="text-xs font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md">2019</span>
          </div>
          <h3 className="text-base font-bold text-slate-900 mt-2">Code on Wages</h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Section 2(y) 50% Basic wage threshold rule & Section 14 minimum 2.0x statutory overtime.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Code 2</span>
            <span className="text-xs font-mono bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md">2020</span>
          </div>
          <h3 className="text-base font-bold text-slate-900 mt-2">Social Security Code</h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            EPF (12%), ESIC (0.75%/3.25%), Gratuity, and Social Security Fund for site workers.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">Code 3</span>
            <span className="text-xs font-mono bg-amber-50 text-amber-700 px-2 py-0.5 rounded-md">2020</span>
          </div>
          <h3 className="text-base font-bold text-slate-900 mt-2">OSH & Working Conditions</h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            BOCW safety standards, 1% welfare cess, mandatory health checkups & PPE protocols.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-purple-600 uppercase tracking-wider">Code 4</span>
            <span className="text-xs font-mono bg-purple-50 text-purple-700 px-2 py-0.5 rounded-md">2020</span>
          </div>
          <h3 className="text-base font-bold text-slate-900 mt-2">Industrial Relations</h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Streamlined worker grievance redressal committees and dispute resolution mechanisms.
          </p>
        </div>
      </div>

      {/* Interactive 50% Wage Rule & Statutory Simulator */}
      <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white rounded-2xl p-6 shadow-xl border border-slate-800">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-400 mb-2">
          <Calculator size={14} />
          Dynamic Statutory Wage & 50% Threshold Simulator
        </div>
        <h3 className="text-lg font-bold text-white tracking-tight">
          Section 2(y) Code on Wages Computation Engine
        </h3>
        <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
          Under India's Code on Wages, if allowances exceed 50% of gross remuneration, the excess is automatically deemed part of the Basic Wage base for EPF and statutory computations.
        </p>

        <form onSubmit={handleSimulate} className="mt-5 grid grid-cols-1 sm:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
              Declared Basic (₹)
            </label>
            <input
              type="number"
              required
              value={basicWage}
              onChange={(e) => setBasicWage(e.target.value)}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white font-mono focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
              HRA (₹)
            </label>
            <input
              type="number"
              value={hra}
              onChange={(e) => setHra(e.target.value)}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white font-mono focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
              Site Allowance (₹)
            </label>
            <input
              type="number"
              value={siteAllowance}
              onChange={(e) => setSiteAllowance(e.target.value)}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white font-mono focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
              Special Allowance (₹)
            </label>
            <input
              type="number"
              value={specialAllowance}
              onChange={(e) => setSpecialAllowance(e.target.value)}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white font-mono focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={wageMutation.isPending}
              className="w-full py-2 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-md disabled:opacity-50"
            >
              {wageMutation.isPending ? 'Calculating...' : 'Evaluate 50% Rule'}
            </button>
          </div>
        </form>

        {simulationResult && (
          <div className="mt-5 pt-4 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
            <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/60">
              <span className="text-slate-400 text-[11px] uppercase tracking-wider">Gross Remuneration</span>
              <p className="text-lg font-bold text-white font-mono mt-1">₹{simulationResult.grossWage?.toLocaleString()}</p>
              <p className="text-[11px] text-slate-400 mt-1">
                Allowances: ₹{simulationResult.totalAllowances?.toLocaleString()} ({((simulationResult.totalAllowances / simulationResult.grossWage) * 100).toFixed(0)}%)
              </p>
            </div>

            <div className={`p-3 rounded-xl border ${simulationResult.isFiftyPercentRuleApplied ? 'bg-amber-950/40 border-amber-700/80 text-amber-300' : 'bg-slate-800/80 border-slate-700/60'}`}>
              <span className="text-[11px] uppercase tracking-wider">50% Statutory Wage Base</span>
              <p className="text-lg font-bold text-white font-mono mt-1">₹{simulationResult.statutoryWageBase?.toLocaleString()}</p>
              <p className="text-[11px] mt-1">
                {simulationResult.isFiftyPercentRuleApplied
                  ? `+₹${simulationResult.fiftyPercentAdjustmentAmount?.toLocaleString()} excess adjusted`
                  : 'No adjustment required'}
              </p>
            </div>

            <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/60">
              <span className="text-slate-400 text-[11px] uppercase tracking-wider">EPF Contribution (12%)</span>
              <p className="text-lg font-bold text-emerald-400 font-mono mt-1">
                ₹{simulationResult.epf?.employeeContribution?.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Employer Match: ₹{simulationResult.epf?.employerContribution?.toLocaleString()}
              </p>
            </div>

            <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/60">
              <span className="text-slate-400 text-[11px] uppercase tracking-wider">Statutory Overtime Rate</span>
              <p className="text-lg font-bold text-amber-400 font-mono mt-1">
                ₹{simulationResult.overtime?.hourlyRateOvertime}/hr
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {simulationResult.overtime?.multiplier}x normal hourly rate (₹{simulationResult.overtime?.hourlyRateNormal}/hr)
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Versioned Rules Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h2 className="text-sm font-bold text-slate-800 tracking-tight">Active Versioned Statutory Rules (Tenant Configuration)</h2>
          <span className="text-xs text-slate-500">{statutoryRules.length} Active Rules Loaded</span>
        </div>

        {isLoadingRules ? (
          <div className="p-12 text-center text-slate-400 text-sm">Loading statutory rules...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                <tr>
                  <th className="py-3 px-4">Rule Code & Name</th>
                  <th className="py-3 px-4">Labour Code</th>
                  <th className="py-3 px-4">Jurisdiction</th>
                  <th className="py-3 px-4">Employee Rate</th>
                  <th className="py-3 px-4">Employer Rate</th>
                  <th className="py-3 px-4">50% Rule</th>
                  <th className="py-3 px-4">Statutory Authority</th>
                  <th className="py-3 px-4">Version</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {statutoryRules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{rule.name}</div>
                      <div className="text-xs font-mono text-slate-500">{rule.code}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {rule.laborCode}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-slate-700">
                      {rule.jurisdiction}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                      {rule.employeeRate ? `${rule.employeeRate}%` : '0%'}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-900">
                      {rule.employerRate ? `${rule.employerRate}%` : '0%'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          rule.fiftyPercentWageRuleEnabled
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {rule.fiftyPercentWageRuleEnabled ? 'Enforced' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 max-w-xs truncate">
                      {rule.statutorySource || 'Central Gazette'}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono font-bold text-slate-700">
                      v{rule.version}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

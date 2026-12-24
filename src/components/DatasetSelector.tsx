import React, { useState, useMemo } from 'react';
import {
  Database,
  Upload,
  Sliders,
  FileSpreadsheet,
  Download,
  CheckCircle,
  AlertCircle,
  Sparkles,
  HelpCircle,
  Eye,
  Table,
  Check,
  X
} from 'lucide-react';
import { DatasetMeta } from '../types';
import { parseCSVDataset, exportDatasetAsCSV } from '../lib/datasets';

interface DatasetSelectorProps {
  currentDataset: DatasetMeta;
  onSelectDatasetId: (id: string) => void;
  syntheticBias: number;
  onChangeSyntheticBias: (bias: number) => void;
  onCustomDatasetLoaded: (meta: DatasetMeta) => void;
}

export const DatasetSelector: React.FC<DatasetSelectorProps> = ({
  currentDataset,
  onSelectDatasetId,
  syntheticBias,
  onChangeSyntheticBias,
  onCustomDatasetLoaded
}) => {
  const [showStudioModal, setShowStudioModal] = useState(false);
  const [csvContent, setCsvContent] = useState('');
  const [targetCol, setTargetCol] = useState('label');
  const [sensitiveCol, setSensitiveCol] = useState('sensitive');
  const [customName, setCustomName] = useState('Custom Enterprise Cohort');
  const [uploadError, setUploadError] = useState<string | null>(null);

  // 7 Domain Datasets + 1 Synthetic Benchmark
  const datasets = [
    { id: 'credit_lending', name: 'Credit & Loan Approval', tag: 'Finance' },
    { id: 'fintech_risk_tier', name: 'Fintech Risk-Tiering & OOD', tag: 'Risk / OOD' },
    { id: 'tech_hiring', name: 'Tech Resume Screening', tag: 'HR' },
    { id: 'healthcare_triage', name: 'Healthcare Risk Triage', tag: 'Clinical' },
    { id: 'criminal_justice', name: 'Pre-Trial Recidivism (COMPAS)', tag: 'Justice' },
    { id: 'higher_education', name: 'University Admissions & Grants', tag: 'Higher Ed' },
    { id: 'auto_insurance', name: 'Auto Insurance Premium Tiers', tag: 'Insurance' },
    { id: 'synthetic_bias', name: 'Synthetic Controllable Bias', tag: 'Benchmark' }
  ];

  // Helper parsing for live CSV inspection
  const inspection = useMemo(() => {
    if (!csvContent.trim()) return null;
    const lines = csvContent.trim().split('\n').filter((l) => l.trim().length > 0);
    if (lines.length < 2) return null;

    const headers = lines[0].split(',').map((h) => h.trim().replace(/^["']|["']$/g, ''));
    const rows = lines.slice(1, 6).map((l) => l.split(',').map((v) => v.trim().replace(/^["']|["']$/g, '')));

    const hasTarget = headers.includes(targetCol);
    const hasSensitive = headers.includes(sensitiveCol);

    // Group detection
    const sensitiveIdx = headers.indexOf(sensitiveCol);
    const targetIdx = headers.indexOf(targetCol);

    const sensitiveSet = new Set<string>();
    const targetSet = new Set<string>();

    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(',').map((v) => v.trim().replace(/^["']|["']$/g, ''));
      if (sensitiveIdx !== -1 && parts[sensitiveIdx]) sensitiveSet.add(parts[sensitiveIdx]);
      if (targetIdx !== -1 && parts[targetIdx]) targetSet.add(parts[targetIdx]);
    }

    const featureCount = headers.filter((h) => h !== targetCol && h !== sensitiveCol).length;

    return {
      headers,
      previewRows: rows,
      totalRows: lines.length - 1,
      hasTarget,
      hasSensitive,
      groups: Array.from(sensitiveSet),
      targetValues: Array.from(targetSet),
      featureCount
    };
  }, [csvContent, targetCol, sensitiveCol]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustomName(file.name.replace(/\.[^/.]+$/, ''));

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvContent(text);

      // Auto-detect columns
      const firstLine = text.trim().split('\n')[0] || '';
      const headers = firstLine.split(',').map((h) => h.trim().replace(/^["']|["']$/g, ''));

      const lowerHeaders = headers.map((h) => h.toLowerCase());
      const targetMatch = headers[lowerHeaders.findIndex((h) => ['label', 'target', 'approved', 'admitted', 'outcome'].includes(h))];
      if (targetMatch) setTargetCol(targetMatch);
      else setTargetCol(headers[headers.length - 1] || 'label');

      const sensitiveMatch = headers[lowerHeaders.findIndex((h) => ['sensitive', 'gender', 'group', 'ethnicity', 'race', 'status'].includes(h))];
      if (sensitiveMatch) setSensitiveCol(sensitiveMatch);
      else setSensitiveCol(headers[0] || 'sensitive');
    };
    reader.readAsText(file);
  };

  const handleProcessCSV = () => {
    try {
      setUploadError(null);
      if (!csvContent.trim()) {
        setUploadError('Please upload a CSV file or paste dataset content.');
        return;
      }
      const parsed = parseCSVDataset(csvContent, targetCol, sensitiveCol, customName);
      onCustomDatasetLoaded(parsed);
      setShowStudioModal(false);
    } catch (err: any) {
      setUploadError(err.message || 'Failed to parse CSV');
    }
  };

  const handleDownloadActiveDatasetCSV = () => {
    const csvStr = exportDatasetAsCSV(currentDataset);
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${currentDataset.id}_template.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleLoadSampleTemplate = (preset: 'lending' | 'recidivism' | 'admissions') => {
    let sample = '';
    if (preset === 'lending') {
      sample = `income_k,credit_score,debt_ratio,employment_years,demographic_group,approved
85,740,0.22,8,Privileged_A,1
72,710,0.28,6,Privileged_A,1
45,620,0.42,3,Unprivileged_B,0
90,780,0.18,10,Privileged_A,1
55,640,0.36,4,Unprivileged_B,0
60,680,0.31,5,Unprivileged_B,1
78,730,0.25,7,Privileged_A,1
48,600,0.45,2,Unprivileged_B,0
82,750,0.20,9,Privileged_A,1
52,630,0.38,3,Unprivileged_B,0
70,690,0.29,6,Unprivileged_B,1
40,590,0.48,2,Unprivileged_B,0
95,800,0.15,11,Privileged_A,1
58,660,0.34,4,Unprivileged_B,0
74,720,0.26,7,Privileged_A,1
62,670,0.32,5,Unprivileged_B,1`;
      setTargetCol('approved');
      setSensitiveCol('demographic_group');
      setCustomName('Sample Loan Portfolio');
    } else if (preset === 'recidivism') {
      sample = `priors_count,juvenile_charges,age,community_ties_pct,subgroup,release_recommended
0,0,38,85,Reference_Cohort,1
1,0,32,70,Reference_Cohort,1
4,1,23,45,Minority_Cohort,0
0,0,45,90,Reference_Cohort,1
2,0,29,60,Minority_Cohort,0
1,0,28,75,Minority_Cohort,1
3,0,26,50,Minority_Cohort,0
0,0,41,80,Reference_Cohort,1
5,2,22,35,Minority_Cohort,0
1,0,34,80,Reference_Cohort,1`;
      setTargetCol('release_recommended');
      setSensitiveCol('subgroup');
      setCustomName('Pre-Trial Bail Audit Sample');
    } else {
      sample = `test_score,gpa,extracurricular_rank,ap_courses,first_gen_status,admitted
92,3.9,85,6,Continuing_Gen,1
88,3.8,78,5,Continuing_Gen,1
74,3.7,82,2,First_Gen,0
95,4.0,90,8,Continuing_Gen,1
78,3.6,70,3,First_Gen,0
82,3.9,88,4,First_Gen,1
90,3.8,75,5,Continuing_Gen,1
70,3.5,65,2,First_Gen,0
85,3.9,92,4,First_Gen,1`;
      setTargetCol('admitted');
      setSensitiveCol('first_gen_status');
      setCustomName('University Admissions Cohort');
    }
    setCsvContent(sample);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
      {/* Header bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center space-x-2.5">
          <Database className="w-5 h-5 text-indigo-600" />
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-base font-semibold text-slate-900">Governance Datasets & Exploration</h2>
              <span className="text-[11px] font-medium bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                7 Domain Cohorts + Synthetic
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Select an industry domain benchmark or prepare custom enterprise data for fairness audits
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleDownloadActiveDatasetCSV}
            className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
            title="Download active dataset as CSV template"
          >
            <Download className="w-3.5 h-3.5 mr-1.5 text-slate-500" />
            Download CSV Template
          </button>

          <button
            onClick={() => setShowStudioModal(true)}
            className="inline-flex items-center px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors"
          >
            <Upload className="w-3.5 h-3.5 mr-1.5 text-indigo-100" />
            Upload & Prepare Custom CSV
          </button>
        </div>
      </div>

      {/* Dataset Selection Tabs Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 pt-4">
        {datasets.map((d) => {
          const isSelected = currentDataset.id === d.id;
          return (
            <button
              key={d.id}
              onClick={() => onSelectDatasetId(d.id)}
              className={`text-left p-2.5 rounded-lg border transition-all flex flex-col justify-between ${
                isSelected
                  ? 'bg-indigo-50/80 border-indigo-300 ring-1 ring-indigo-400'
                  : 'bg-slate-50/70 border-slate-200 hover:border-slate-300 hover:bg-slate-100/70'
              }`}
            >
              <div className="flex items-center justify-between w-full mb-1">
                <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                  {d.tag}
                </span>
                {isSelected && <span className="w-2 h-2 rounded-full bg-indigo-600"></span>}
              </div>
              <p className="text-xs font-semibold text-slate-800 line-clamp-2">{d.name}</p>
            </button>
          );
        })}
      </div>

      {/* Synthetic Bias Controller if active */}
      {currentDataset.id === 'synthetic_bias' && (
        <div className="mt-4 p-3.5 bg-amber-50/60 border border-amber-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <Sliders className="w-4 h-4 text-amber-700" />
            <div>
              <span className="text-xs font-semibold text-amber-900">Synthetic Bias Intensity</span>
              <p className="text-[11px] text-amber-700">Injected label disparity across sensitive groups</p>
            </div>
          </div>
          <div className="flex items-center space-x-3 w-full sm:w-64">
            <input
              type="range"
              min="0"
              max="0.8"
              step="0.05"
              value={syntheticBias}
              onChange={(e) => onChangeSyntheticBias(parseFloat(e.target.value))}
              className="w-full accent-amber-600 cursor-pointer"
            />
            <span className="text-xs font-bold text-amber-900 w-12 text-right">
              {Math.round(syntheticBias * 100)}%
            </span>
          </div>
        </div>
      )}

      {/* Current Dataset Metadata Badges */}
      <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
        <div>
          <span className="text-slate-400 font-medium">Domain Task:</span>{' '}
          <span className="font-medium text-slate-800">{currentDataset.task}</span>
        </div>
        <div>
          <span className="text-slate-400 font-medium">Sensitive Feature:</span>{' '}
          <span className="font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
            {currentDataset.sensitiveAttributeName}
          </span>
        </div>
        <div>
          <span className="text-slate-400 font-medium">Protected Subgroups:</span>{' '}
          <span className="font-medium text-slate-700">{currentDataset.privilegedGroup}</span> vs{' '}
          <span className="font-medium text-slate-700">{currentDataset.unprivilegedGroup}</span>
        </div>
        <div>
          <span className="text-slate-400 font-medium">Records:</span>{' '}
          <span className="font-medium text-slate-800">{currentDataset.data.length} sample points</span>
        </div>
        <div>
          <span className="text-slate-400 font-medium">Model Inputs:</span>{' '}
          <span className="font-medium text-slate-800">{currentDataset.featureNames.length} numerical predictors</span>
        </div>
      </div>

      {/* Custom CSV Upload & Preparation Studio Modal */}
      {showStudioModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-slate-200 flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Data Preparation & Custom CSV Studio
                  </h3>
                  <p className="text-xs text-slate-500">
                    Inspect schema, validate column types, and prepare custom datasets for fairness auditing
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowStudioModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 overflow-y-auto flex-1 pr-1">
              {/* Preparation Guidance Checklist */}
              <div className="p-3 bg-indigo-50/60 border border-indigo-100 rounded-xl text-xs text-indigo-900">
                <span className="font-bold flex items-center mb-1 text-indigo-950">
                  <Sparkles className="w-3.5 h-3.5 mr-1 text-indigo-600" />
                  Format Requirements for Fairness Governance Audits:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-1.5 text-[11px] text-indigo-800">
                  <div className="bg-white/80 p-2 rounded-lg border border-indigo-100">
                    <strong>1. Binary Target (0 or 1):</strong> Loan approved, admitted, shortlisted, etc.
                  </div>
                  <div className="bg-white/80 p-2 rounded-lg border border-indigo-100">
                    <strong>2. Sensitive Attribute:</strong> Demographic category with 2 distinct groups.
                  </div>
                  <div className="bg-white/80 p-2 rounded-lg border border-indigo-100">
                    <strong>3. Numerical Predictors:</strong> Scores, income, counts, percentages, etc.
                  </div>
                </div>
              </div>

              {/* Upload Input & Presets */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Dataset Name
                  </label>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="w-full text-xs px-3 py-1.5 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Upload Local CSV File
                  </label>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleFileUpload}
                    className="block w-full text-xs text-slate-500 file:mr-3 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                  />
                </div>
              </div>

              {/* Quick Template Presets */}
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="text-slate-500 font-medium">Quick Sample Templates:</span>
                <button
                  onClick={() => handleLoadSampleTemplate('lending')}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-[11px] font-medium"
                >
                  Loan Portfolio Template
                </button>
                <button
                  onClick={() => handleLoadSampleTemplate('recidivism')}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-[11px] font-medium"
                >
                  Criminal Justice Template
                </button>
                <button
                  onClick={() => handleLoadSampleTemplate('admissions')}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-[11px] font-medium"
                >
                  University Admissions Template
                </button>
              </div>

              {/* Raw CSV Text Area */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  CSV Raw Data (Paste or Edit)
                </label>
                <textarea
                  rows={4}
                  value={csvContent}
                  onChange={(e) => setCsvContent(e.target.value)}
                  placeholder="Paste comma-separated rows with header line..."
                  className="w-full text-xs font-mono p-2.5 border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              {/* Column Mapping Inputs */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sensitive Attribute Column Name
                  </label>
                  <input
                    type="text"
                    value={sensitiveCol}
                    onChange={(e) => setSensitiveCol(e.target.value)}
                    placeholder="e.g. demographic_group"
                    className="w-full text-xs px-3 py-1.5 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Label Column Name (0/1)
                  </label>
                  <input
                    type="text"
                    value={targetCol}
                    onChange={(e) => setTargetCol(e.target.value)}
                    placeholder="e.g. approved"
                    className="w-full text-xs px-3 py-1.5 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Live CSV Inspection & Data Validation Card */}
              {inspection && (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span className="flex items-center">
                      <Table className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
                      Live Data Table & Schema Preview ({inspection.totalRows} records)
                    </span>
                    <span className="text-[11px] text-slate-500 font-normal">
                      {inspection.featureCount} Features Detected
                    </span>
                  </div>

                  {/* Validation badges */}
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md font-medium ${
                        inspection.hasTarget
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {inspection.hasTarget ? <Check className="w-3 h-3 mr-1" /> : <AlertCircle className="w-3 h-3 mr-1" />}
                      Target: "{targetCol}" ({inspection.targetValues.join(', ') || 'none'})
                    </span>

                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md font-medium ${
                        inspection.hasSensitive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {inspection.hasSensitive ? <Check className="w-3 h-3 mr-1" /> : <AlertCircle className="w-3 h-3 mr-1" />}
                      Sensitive: "{sensitiveCol}" ({inspection.groups.join(' vs ') || 'none'})
                    </span>
                  </div>

                  {/* Preview Table */}
                  <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white">
                    <table className="min-w-full divide-y divide-slate-200 text-[11px]">
                      <thead className="bg-slate-50 text-slate-600 font-semibold">
                        <tr>
                          {inspection.headers.map((h, i) => (
                            <th key={i} className="px-2.5 py-1.5 text-left">
                              {h === targetCol ? (
                                <span className="text-emerald-700 underline decoration-emerald-400">{h}</span>
                              ) : h === sensitiveCol ? (
                                <span className="text-indigo-700 underline decoration-indigo-400">{h}</span>
                              ) : (
                                h
                              )}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {inspection.previewRows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-slate-50">
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="px-2.5 py-1 text-slate-700">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {uploadError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center">
                  <AlertCircle className="w-4 h-4 mr-2 shrink-0 text-rose-600" />
                  {uploadError}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                Ready to train baseline and evaluate bias mitigation strategies.
              </span>
              <div className="flex space-x-2">
                <button
                  onClick={() => setShowStudioModal(false)}
                  className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={handleProcessCSV}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs"
                >
                  Load & Run Governance Audit
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  SkipBack,
  X,
  Sparkles,
  Gauge,
  ChevronRight,
  ChevronLeft,
  Eye,
  Sliders,
  Scale,
  ShieldCheck,
  BarChart3,
  FileSpreadsheet,
  CheckCircle2
} from 'lucide-react';
import { DatasetMeta, MitigationType } from '../types';

export interface DemoChapter {
  id: number;
  startTime: number; // seconds (0 to 120)
  endTime: number; // seconds
  title: string;
  subtitle: string;
  targetSectionId: string;
  datasetId: string;
  strategy: MitigationType;
  narration: string;
  keyTakeaway: string;
  icon: React.ComponentType<{ className?: string }>;
  action?: 'none' | 'optimize_eo' | 'optimize_dp' | 'open_audit' | 'close_modals';
}

interface AnimatedDemoControllerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectDatasetId: (id: string) => void;
  onSelectStrategy: (strategy: MitigationType) => void;
  onOptimizeCriteria: (criteria: 'equal_opportunity' | 'demographic_parity') => void;
  onOpenReport: () => void;
  onCloseReport: () => void;
  currentDataset: DatasetMeta;
  activeStrategy: MitigationType;
}

export const DEMO_CHAPTERS: DemoChapter[] = [
  {
    id: 1,
    startTime: 0,
    endTime: 15,
    title: 'Algorithmic Governance & The Bias Problem',
    subtitle: 'Why machine learning systems amplify historical disparities',
    targetSectionId: 'header-section',
    datasetId: 'credit_lending',
    strategy: 'baseline',
    action: 'close_modals',
    icon: Scale,
    narration:
      'Unconstrained machine learning models trained on historical data reproduce and often magnify systemic biases against protected demographic cohorts. In credit lending, qualified applicants from underrepresented backgrounds are rejected at significantly higher rates, leading to severe legal and ethical penalties.',
    keyTakeaway: 'Baseline models suffer an alarming 28% demographic parity gap and fail the statutory EEOC 80% rule.'
  },
  {
    id: 2,
    startTime: 15,
    endTime: 30,
    title: 'Multi-Domain Industry Benchmarks & CSV Studio',
    subtitle: 'Explore 6 real-world domain cohorts or audit custom enterprise data',
    targetSectionId: 'section-dataset-selector',
    datasetId: 'tech_hiring',
    strategy: 'baseline',
    action: 'close_modals',
    icon: FileSpreadsheet,
    narration:
      'The platform includes 6 real-world governance datasets: Credit Lending (ECOA), Tech Resume Screening (NYC Local Law 144), Healthcare Risk Triage (HHS), Criminal Justice Recidivism (COMPAS / DOJ), Higher Ed Admissions (Title VI), and Auto Insurance Telematics (NAIC), plus a Data Preparation Studio for custom CSV validation.',
    keyTakeaway: 'Auditors can stress-test synthetic bias or drag-and-drop custom corporate datasets with automated schema verification.'
  },
  {
    id: 3,
    startTime: 30,
    endTime: 45,
    title: 'Core Governance Metrics & EEOC 80% Rule',
    subtitle: 'Mathematical formulation of Demographic Parity and Equal Opportunity',
    targetSectionId: 'section-metrics-overview',
    datasetId: 'tech_hiring',
    strategy: 'baseline',
    action: 'close_modals',
    icon: BarChart3,
    narration:
      'We measure four pillars of algorithmic fairness: Demographic Parity Gap (acceptance rate differences), Equal Opportunity Gap (disparity in True Positive Rates / Recall), Disparate Impact Ratio, and Equalized Odds. Under the EEOC Four-Fifths rule, any selection ratio under 80% constitutes statutory adverse impact.',
    keyTakeaway: 'The KPI dashboard flags compliance alerts and quantifies accuracy trade-offs in real time.'
  },
  {
    id: 4,
    startTime: 45,
    endTime: 60,
    title: 'Regulatory Scenario & Compliance Mandates',
    subtitle: 'Connecting mathematical metrics to enforceable legal frameworks',
    targetSectionId: 'section-scenario-walkthrough',
    datasetId: 'tech_hiring',
    strategy: 'baseline',
    action: 'close_modals',
    icon: ShieldCheck,
    narration:
      'Every dataset and mitigation is mapped directly to federal and international governance mandates—including CFPB Equal Credit Opportunity Act, NYC Local Law 144 for automated hiring, EU AI Act High-Risk Conformity, and NIST AI Risk Management Framework 1.0, detailing decision stakes and compliance recommendations.',
    keyTakeaway: 'Translates algorithmic metrics into board-level compliance findings and legal risk assessments.'
  },
  {
    id: 5,
    startTime: 60,
    endTime: 75,
    title: 'In-Processing Mitigation: Sample Reweighting',
    subtitle: 'Kamiran & Calders sample weight balancing during model training',
    targetSectionId: 'section-mitigation-comparison',
    datasetId: 'tech_hiring',
    strategy: 'reweighting',
    action: 'close_modals',
    icon: Sparkles,
    narration:
      'In-processing mitigation reweights training observations by their inverse joint probability: W(S, Y) = [P(S) × P(Y)] / P(S, Y). By counteracting historical underrepresentation of favorable outcomes in protected groups, the classifier learns unbiased decision boundaries prior to test inference.',
    keyTakeaway: 'Reduces the demographic parity gap significantly while preserving model training convergence.'
  },
  {
    id: 6,
    startTime: 75,
    endTime: 90,
    title: 'Post-Processing: Dynamic Threshold Tuning',
    subtitle: 'Optimizing group decision boundaries without retraining',
    targetSectionId: 'section-interactive-thresholds',
    datasetId: 'tech_hiring',
    strategy: 'threshold_tuning',
    action: 'optimize_eo',
    icon: Sliders,
    narration:
      'When retraining is prohibited or cost-prohibitive, post-processing optimizes group-specific classification thresholds (τ_priv vs τ_unpriv). Auditors can use interactive sliders or 1-click Auto-Optimizers for Equal Opportunity or Demographic Parity to discover the mathematical Pareto optimum.',
    keyTakeaway: 'Calibrating group cutoffs eliminates the True Positive Rate gap to < 3% with virtually zero loss in overall accuracy.'
  },
  {
    id: 7,
    startTime: 90,
    endTime: 105,
    title: 'Deep Visual Diagnostics & Pareto Frontier',
    subtitle: 'Probability density curves, 80% spectrum, and error rate asymmetry',
    targetSectionId: 'section-governance-charts',
    datasetId: 'tech_hiring',
    strategy: 'threshold_tuning',
    action: 'close_modals',
    icon: BarChart3,
    narration:
      'Explore four visual diagnostic tools: (1) Continuous probability density curves comparing group score distributions against decision cutoffs, (2) Statutory 80% Disparate Impact status, (3) False Negative rate asymmetry (unjustified denials), and (4) the simulated Pareto frontier between accuracy and fairness.',
    keyTakeaway: 'Proves empirically that achieving equitable outcomes requires sacrificing less than 1.5% in classification precision.'
  },
  {
    id: 8,
    startTime: 105,
    endTime: 120,
    title: 'Model Governance Cards & Python Library Export',
    subtitle: 'Conformity assessment export and full Python package replication',
    targetSectionId: 'section-group-breakdown',
    datasetId: 'tech_hiring',
    strategy: 'threshold_tuning',
    action: 'open_audit',
    icon: CheckCircle2,
    narration:
      'Complete the audit lifecycle by inspecting subgroup confusion matrices, generating an exportable NIST AI RMF Model Card in structured JSON format, and accessing the exact Python code reproducing this pipeline using the HelloAGit/ai-governance-metrics library.',
    keyTakeaway: 'Equips data science and risk teams with audit-ready documentation and programmatic reproducibility.'
  }
];

export const AnimatedDemoController: React.FC<AnimatedDemoControllerProps> = ({
  isOpen,
  onClose,
  onSelectDatasetId,
  onSelectStrategy,
  onOptimizeCriteria,
  onOpenReport,
  onCloseReport,
  currentDataset,
  activeStrategy
}) => {
  const TOTAL_DURATION = 120; // 120 seconds
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [spotlightActive, setSpotlightActive] = useState<boolean>(true);

  const lastExecutedChapterRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);

  // Active Chapter calculation
  const activeChapter = useMemo(() => {
    const found = DEMO_CHAPTERS.find(
      (c) => currentTime >= c.startTime && currentTime < c.endTime
    );
    return found || DEMO_CHAPTERS[DEMO_CHAPTERS.length - 1];
  }, [currentTime]);

  // Handle Application State sync when chapter changes
  useEffect(() => {
    if (!isOpen) return;

    if (lastExecutedChapterRef.current !== activeChapter.id) {
      lastExecutedChapterRef.current = activeChapter.id;

      // 1. Sync dataset
      if (currentDataset.id !== activeChapter.datasetId) {
        onSelectDatasetId(activeChapter.datasetId);
      }

      // 2. Sync strategy
      if (activeStrategy !== activeChapter.strategy) {
        onSelectStrategy(activeChapter.strategy);
      }

      // 3. Special actions
      if (activeChapter.action === 'optimize_eo') {
        setTimeout(() => {
          onOptimizeCriteria('equal_opportunity');
        }, 400);
      } else if (activeChapter.action === 'open_audit') {
        setTimeout(() => {
          onOpenReport();
        }, 800);
      } else {
        onCloseReport();
      }

      // 4. Smooth scroll to target section
      if (activeChapter.targetSectionId && spotlightActive) {
        setTimeout(() => {
          const el = document.getElementById(activeChapter.targetSectionId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.add('ring-4', 'ring-indigo-500/50', 'transition-all', 'duration-500');
            setTimeout(() => {
              el.classList.remove('ring-4', 'ring-indigo-500/50');
            }, 3000);
          }
        }, 200);
      }
    }
  }, [
    isOpen,
    activeChapter,
    currentDataset.id,
    activeStrategy,
    onSelectDatasetId,
    onSelectStrategy,
    onOptimizeCriteria,
    onOpenReport,
    onCloseReport,
    spotlightActive
  ]);

  // Main 120s timer loop with precise high-resolution delta
  useEffect(() => {
    if (!isOpen || !isPlaying) {
      lastTickRef.current = null;
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      return;
    }

    const tick = (now: number) => {
      if (lastTickRef.current !== null) {
        const deltaSeconds = ((now - lastTickRef.current) / 1000) * playbackSpeed;
        setCurrentTime((prev) => {
          const next = prev + deltaSeconds;
          if (next >= TOTAL_DURATION) {
            setIsPlaying(false);
            return TOTAL_DURATION;
          }
          return next;
        });
      }
      lastTickRef.current = now;
      animationFrameRef.current = requestAnimationFrame(tick);
    };

    animationFrameRef.current = requestAnimationFrame(tick);

    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isOpen, isPlaying, playbackSpeed]);

  // Keyboard shortcut listener: Space = Play/Pause, Esc = Exit
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' && (e.target as HTMLElement).tagName !== 'INPUT' && (e.target as HTMLElement).tagName !== 'TEXTAREA') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        setCurrentTime((t) => Math.min(TOTAL_DURATION, t + 5));
      } else if (e.key === 'ArrowLeft') {
        setCurrentTime((t) => Math.max(0, t - 5));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Format time mm:ss
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const remainingSeconds = Math.max(0, TOTAL_DURATION - currentTime);
  const progressPercent = (currentTime / TOTAL_DURATION) * 100;

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    setCurrentTime(ratio * TOTAL_DURATION);
  };

  const handleJumpToChapter = (chapter: DemoChapter) => {
    setCurrentTime(chapter.startTime);
  };

  const handleNextChapter = () => {
    const currentIndex = DEMO_CHAPTERS.findIndex((c) => c.id === activeChapter.id);
    if (currentIndex < DEMO_CHAPTERS.length - 1) {
      setCurrentTime(DEMO_CHAPTERS[currentIndex + 1].startTime);
    }
  };

  const handlePrevChapter = () => {
    const currentIndex = DEMO_CHAPTERS.findIndex((c) => c.id === activeChapter.id);
    if (currentIndex > 0) {
      setCurrentTime(DEMO_CHAPTERS[currentIndex - 1].startTime);
    } else {
      setCurrentTime(0);
    }
  };

  const handleToggleSpeed = () => {
    if (playbackSpeed === 1) setPlaybackSpeed(1.5);
    else if (playbackSpeed === 1.5) setPlaybackSpeed(2);
    else setPlaybackSpeed(1);
  };

  const ChapterIcon = activeChapter.icon;

  return (
    <>
      {/* Docked Presentation Bar */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[95%] max-w-4xl transition-all duration-300">
        <div className="bg-slate-900/95 backdrop-blur-md text-white rounded-2xl shadow-2xl border border-slate-700/80 p-4 overflow-hidden">
          {/* Top Info Bar */}
          <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-800">
            <div className="flex items-center space-x-2">
              <span className="flex h-2.5 w-2.5 relative">
                {isPlaying && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                )}
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
              <span className="text-xs font-bold tracking-wide uppercase text-indigo-300">
                120-Second Guided Tour
              </span>
              <span className="text-[11px] text-slate-400">
                &bull; Chapter {activeChapter.id} of {DEMO_CHAPTERS.length}
              </span>
            </div>

            <div className="flex items-center space-x-2 text-xs">
              <span className="font-mono text-emerald-400 font-semibold">
                {formatTime(currentTime)}
              </span>
              <span className="text-slate-500 font-mono">/ 2:00</span>
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                (-{formatTime(remainingSeconds)})
              </span>

              <button
                onClick={() => setSpotlightActive(!spotlightActive)}
                className={`p-1 rounded-md text-xs transition-colors ${
                  spotlightActive ? 'text-indigo-300 bg-indigo-900/50' : 'text-slate-400 hover:text-slate-200'
                }`}
                title={spotlightActive ? 'Auto-focus spotlight enabled' : 'Auto-focus spotlight disabled'}
              >
                <Eye className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setIsMinimized(!isMinimized)}
                className="text-slate-400 hover:text-slate-200 p-1 text-[11px] font-medium"
              >
                {isMinimized ? 'Expand' : 'Collapse'}
              </button>

              <button
                onClick={onClose}
                className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-800 transition-colors"
                title="Exit 120s Demo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Interactive Scrubbable 120s Timeline Bar */}
          <div className="relative mb-3 group cursor-pointer" onClick={handleSeek}>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-linear-to-r from-indigo-500 via-indigo-400 to-emerald-400 transition-all duration-100"
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>

            {/* Chapter Markers */}
            <div className="absolute inset-0 flex justify-between pointer-events-none px-0.5">
              {DEMO_CHAPTERS.map((ch) => {
                const markPercent = (ch.startTime / TOTAL_DURATION) * 100;
                return (
                  <div
                    key={ch.id}
                    className="h-2 w-0.5 bg-slate-700 pointer-events-auto hover:bg-indigo-300 transition-colors"
                    style={{ position: 'absolute', left: `${markPercent}%` }}
                    title={`Chapter ${ch.id}: ${ch.title}`}
                  />
                );
              })}
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* Active Chapter Details */}
              <div className="flex items-start gap-3 my-2">
                <div className="p-2 bg-indigo-600/30 border border-indigo-500/40 rounded-xl text-indigo-300 shrink-0 mt-0.5">
                  <ChapterIcon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-0.5">
                    <h3 className="text-sm font-bold text-white tracking-tight">
                      {activeChapter.title}
                    </h3>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-indigo-300 border border-slate-700">
                      {activeChapter.subtitle}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed mb-1.5">
                    {activeChapter.narration}
                  </p>

                  <div className="inline-flex items-center text-[11px] font-medium text-emerald-400 bg-emerald-950/50 border border-emerald-800/60 px-2.5 py-0.5 rounded-md">
                    <Sparkles className="w-3 h-3 mr-1.5 text-emerald-400" />
                    <strong>Key Insight:</strong>&nbsp;{activeChapter.keyTakeaway}
                  </div>
                </div>
              </div>

              {/* Transport & Playback Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                {/* Chapter jump buttons */}
                <div className="flex items-center space-x-1">
                  <button
                    onClick={handlePrevChapter}
                    className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                    title="Previous Chapter"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => setCurrentTime((t) => Math.max(0, t - 10))}
                    className="px-2 py-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 text-[11px] font-mono"
                    title="Rewind 10 seconds"
                  >
                    -10s
                  </button>

                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-md transition-colors"
                    title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>

                  <button
                    onClick={() => setCurrentTime((t) => Math.min(TOTAL_DURATION, t + 10))}
                    className="px-2 py-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 text-[11px] font-mono"
                    title="Fast forward 10 seconds"
                  >
                    +10s
                  </button>

                  <button
                    onClick={handleNextChapter}
                    className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                    title="Next Chapter"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => {
                      setCurrentTime(0);
                      setIsPlaying(true);
                    }}
                    className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                    title="Replay from Beginning"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Speed Multiplier & Chapter Quick Navigation */}
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handleToggleSpeed}
                    className="inline-flex items-center px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-md font-mono text-[11px] border border-slate-700"
                    title="Playback speed"
                  >
                    <Gauge className="w-3 h-3 mr-1 text-indigo-400" />
                    {playbackSpeed}x Speed
                  </button>

                  {/* Chapter Quick Pills */}
                  <div className="hidden sm:flex items-center space-x-1">
                    {DEMO_CHAPTERS.map((ch) => (
                      <button
                        key={ch.id}
                        onClick={() => handleJumpToChapter(ch)}
                        className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center transition-all ${
                          activeChapter.id === ch.id
                            ? 'bg-indigo-500 text-white ring-2 ring-indigo-400 ring-offset-1 ring-offset-slate-900'
                            : currentTime >= ch.endTime
                            ? 'bg-emerald-900 text-emerald-300'
                            : 'bg-slate-800 text-slate-500 hover:text-slate-300'
                        }`}
                        title={`Jump to Chapter ${ch.id}: ${ch.title}`}
                      >
                        {ch.id}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
};

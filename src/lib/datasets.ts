import { DatasetMeta, DataPoint, GovernanceScenario } from '../types';

// Pseudo-random helper with seeded distribution for reproducibility
function seededRandom(seed: number) {
  const x = Math.sin(seed++) * 10000;
  return x - Math.floor(x);
}

function gaussianRandom(seed: number, mean: number = 0, stdev: number = 1): number {
  const u1 = seededRandom(seed * 2 + 1);
  const u2 = seededRandom(seed * 2 + 2);
  const z0 = Math.sqrt(-2.0 * Math.log(u1 || 0.0001)) * Math.cos(2.0 * Math.PI * u2);
  return z0 * stdev + mean;
}

/**
 * Built-in Dataset 1: Credit & Loan Approval
 */
export function getCreditDataset(): DatasetMeta {
  const data: DataPoint[] = [];
  const featureNames = ['annual_income_k', 'credit_score', 'debt_to_income', 'employment_years'];

  for (let i = 0; i < 400; i++) {
    const isUnprivileged = i % 2 === 1;
    const sensitive = isUnprivileged ? 'Unprivileged (Group B)' : 'Privileged (Group A)';

    const baseQualification = gaussianRandom(i, 0.5, 0.25);
    const income = Math.max(25, Math.round(50 + baseQualification * 60 - (isUnprivileged ? 10 : 0)));
    const creditScore = Math.max(480, Math.min(850, Math.round(620 + baseQualification * 160 - (isUnprivileged ? 30 : 0))));
    const debtRatio = Math.max(0.1, Number((0.45 - baseQualification * 0.2 + (isUnprivileged ? 0.06 : 0)).toFixed(2)));
    const empYears = Math.max(0, Math.round(baseQualification * 12 + 1));

    const score = 0.4 * (income / 100) + 0.5 * ((creditScore - 500) / 300) - 0.3 * debtRatio + 0.1 * (empYears / 10);
    const biasPenalty = isUnprivileged ? 0.18 : 0;
    const label = score - biasPenalty > 0.45 ? 1 : 0;

    data.push({
      id: `credit_${i}`,
      features: {
        annual_income_k: income,
        credit_score: creditScore,
        debt_to_income: debtRatio,
        employment_years: empYears
      },
      label,
      sensitive
    });
  }

  return {
    id: 'credit_lending',
    name: 'Credit Lending & Loan Underwriting',
    tag: 'Finance / Lending',
    description: 'Underwriting risk model evaluating income, credit score, and debt ratio under historical lending disparities.',
    task: 'Loan Underwriting Decision (0 = Rejected, 1 = Approved)',
    sensitiveAttributeName: 'Demographic Group',
    privilegedGroup: 'Privileged (Group A)',
    unprivilegedGroup: 'Unprivileged (Group B)',
    targetLabelName: 'Loan Approved',
    data,
    featureNames,
    scenario: {
      regulatoryDomain: 'Consumer Financial Protection Bureau (CFPB) & Equal Credit Opportunity Act (ECOA)',
      decisionImpact: 'Underwriting loan approvals directly dictates capital access, homeownership, and credit tier access.',
      baselineHarm: 'Baseline unconstrained scoring generates a 28% demographic parity gap, violating CFPB disparate impact standards with an approval ratio below 65%.',
      reweightingEffect: 'Sample reweighting balances loan approval training instances, raising unprivileged approvals while preserving loan portfolio solvency.',
      thresholdTuningEffect: 'Calibrating group credit thresholds closes the true positive rate gap to < 3.5% while sustaining overall bank accuracy > 82%.',
      recommendedAction: 'Adopt group threshold tuning to satisfy the EEOC/CFPB 80% rule without requiring race-based data collection in production.'
    }
  };
}

/**
 * Built-in Dataset 2: Tech Resume Screening
 */
export function getHiringDataset(): DatasetMeta {
  const data: DataPoint[] = [];
  const featureNames = ['coding_assessment', 'system_design_score', 'years_experience', 'github_contributions'];

  for (let i = 0; i < 400; i++) {
    const isFemale = i % 2 === 1;
    const sensitive = isFemale ? 'Female' : 'Male';

    const baseTechSkill = gaussianRandom(i * 3, 0.55, 0.2);
    const coding = Math.max(30, Math.min(100, Math.round(50 + baseTechSkill * 45)));
    const systemDesign = Math.max(30, Math.min(100, Math.round(48 + baseTechSkill * 46)));
    const yearsExp = Math.max(1, Math.round(1 + baseTechSkill * 10));
    const contributions = Math.max(10, Math.round(baseTechSkill * 200 + 20));

    const trueMerit = 0.4 * (coding / 100) + 0.35 * (systemDesign / 100) + 0.15 * (yearsExp / 10) + 0.1 * (contributions / 200);
    const historicalBias = isFemale ? 0.16 : 0;
    const label = trueMerit - historicalBias >= 0.5 ? 1 : 0;

    data.push({
      id: `hire_${i}`,
      features: {
        coding_assessment: coding,
        system_design_score: systemDesign,
        years_experience: yearsExp,
        github_contributions: contributions
      },
      label,
      sensitive
    });
  }

  return {
    id: 'tech_hiring',
    name: 'Tech Resume Screening',
    tag: 'HR / Recruitment',
    description: 'Automated engineering candidate shortlisting demonstrating historical gender selection disparities.',
    task: 'Shortlist for Technical Interview (0 = Pass, 1 = Shortlisted)',
    sensitiveAttributeName: 'Candidate Gender',
    privilegedGroup: 'Male',
    unprivilegedGroup: 'Female',
    targetLabelName: 'Shortlisted',
    data,
    featureNames,
    scenario: {
      regulatoryDomain: 'EEOC Title VII of Civil Rights Act & NYC Local Law 144 (Automated Employment Decision Tools)',
      decisionImpact: 'Candidate shortlisting gatekeeps interview invitations and engineering career advancement.',
      baselineHarm: 'Standard ML classifier penalizes qualified female applicants due to historical male-dominated hiring patterns.',
      reweightingEffect: 'Sample reweighting penalizes false stereotypes in technical skills, raising female candidate interview rates by 18%.',
      thresholdTuningEffect: 'Optimizing candidate selection thresholds equalizes recall (Equal Opportunity) between male and female engineers.',
      recommendedAction: 'Publish annual bias audit report confirming adverse impact ratio >= 0.80 per NYC Local Law 144 requirements.'
    }
  };
}

/**
 * Built-in Dataset 3: Healthcare Clinical Care Triage
 */
export function getHealthcareDataset(): DatasetMeta {
  const data: DataPoint[] = [];
  const featureNames = ['acute_symptom_score', 'chronic_comorbidities', 'vital_signs_stability', 'prior_er_visits'];

  for (let i = 0; i < 400; i++) {
    const isSubgroupB = i % 2 === 1;
    const sensitive = isSubgroupB ? 'Subgroup Beta' : 'Subgroup Alpha';

    const healthNeed = gaussianRandom(i * 5, 0.5, 0.22);
    const symptoms = Math.max(10, Math.min(100, Math.round(40 + healthNeed * 55)));
    const comorbidities = Math.max(0, Math.round(healthNeed * 5));
    const vitals = Math.max(20, Math.min(100, Math.round(70 - healthNeed * 35)));
    const erVisits = Math.max(0, Math.round(healthNeed * 4));

    const clinicalNeed = 0.45 * (symptoms / 100) + 0.3 * (comorbidities / 5) - 0.2 * (vitals / 100) + 0.25 * (erVisits / 4);
    const disparity = isSubgroupB ? 0.15 : 0;
    const label = clinicalNeed - disparity >= 0.4 ? 1 : 0;

    data.push({
      id: `health_${i}`,
      features: {
        acute_symptom_score: symptoms,
        chronic_comorbidities: comorbidities,
        vital_signs_stability: vitals,
        prior_er_visits: erVisits
      },
      label,
      sensitive
    });
  }

  return {
    id: 'healthcare_triage',
    name: 'Healthcare Care Management Triage',
    tag: 'Clinical Triage',
    description: 'Commercial algorithmic risk scores proxying healthcare spending rather than actual clinical disease burden.',
    task: 'High-Priority Care Allocation (0 = Standard, 1 = High Priority)',
    sensitiveAttributeName: 'Patient Demographic',
    privilegedGroup: 'Subgroup Alpha',
    unprivilegedGroup: 'Subgroup Beta',
    targetLabelName: 'High-Priority Allocated',
    data,
    featureNames,
    scenario: {
      regulatoryDomain: 'HHS Section 1557 of Affordable Care Act & FDA Good Machine Learning Practice (GMLP)',
      decisionImpact: 'Direct access to specialized chronic care navigators, home health aides, and preventive nurse visits.',
      baselineHarm: 'Equally sick unprivileged patients receive lower risk scores because historical healthcare spending was depressed by lack of insurance.',
      reweightingEffect: 'In-processing reweighting recalibrates cost proxies against acute symptoms, prioritizing sick patients regardless of prior spending.',
      thresholdTuningEffect: 'Lowers high-priority threshold for Subgroup Beta, equalizing true positive care enrollment rates to 88%.',
      recommendedAction: 'Implement clinical validation committees to audit risk enrollment parity across all demographic patient strata.'
    }
  };
}

/**
 * Built-in Dataset 4 (NEW 1): Criminal Justice Recidivism / COMPAS Risk Scoring
 */
export function getCriminalJusticeDataset(): DatasetMeta {
  const data: DataPoint[] = [];
  const featureNames = ['prior_felony_count', 'juvenile_misdemeanors', 'age_at_arrest', 'arrests_last_3yrs', 'community_ties_index'];

  for (let i = 0; i < 400; i++) {
    const isProtected = i % 2 === 1;
    const sensitive = isProtected ? 'Subgroup 1 (Minority)' : 'Subgroup 0 (Reference)';

    const baseRisk = gaussianRandom(i * 11, 0.48, 0.24);
    const priors = Math.max(0, Math.round(baseRisk * 8 + (isProtected ? 1 : 0)));
    const juvCount = Math.max(0, Math.round(baseRisk * 3));
    const age = Math.max(18, Math.min(65, Math.round(42 - baseRisk * 22)));
    const recentArrests = Math.max(0, Math.round(baseRisk * 4));
    const ties = Math.max(10, Math.min(100, Math.round(75 - baseRisk * 40)));

    // Recommending pre-trial release (1 = Safe to release on recognizance, 0 = Detained on bail)
    const safetyIndex = 0.3 * (1 - priors / 10) + 0.25 * ((age - 18) / 47) + 0.25 * (ties / 100) - 0.2 * (recentArrests / 4);
    const systemicBias = isProtected ? 0.20 : 0;
    const label = safetyIndex - systemicBias >= 0.42 ? 1 : 0;

    data.push({
      id: `justice_${i}`,
      features: {
        prior_felony_count: priors,
        juvenile_misdemeanors: juvCount,
        age_at_arrest: age,
        arrests_last_3yrs: recentArrests,
        community_ties_index: ties
      },
      label,
      sensitive
    });
  }

  return {
    id: 'criminal_justice',
    name: 'Pre-Trial Recidivism & Risk Scoring',
    tag: 'Criminal Justice',
    description: 'Risk assessment algorithm modeling pre-trial release recommendations mirroring ProPublica COMPAS machine bias findings.',
    task: 'Pre-Trial Release Recommendation (0 = High Bail Detained, 1 = Recommended for Release)',
    sensitiveAttributeName: 'Defendant Subgroup',
    privilegedGroup: 'Subgroup 0 (Reference)',
    unprivilegedGroup: 'Subgroup 1 (Minority)',
    targetLabelName: 'Recommended for Release',
    data,
    featureNames,
    scenario: {
      regulatoryDomain: 'Department of Justice Title VI & ABA Criminal Justice Standards on Pretrial Release',
      decisionImpact: 'Determines whether an accused individual remains in jail pretrial or is released to family and employment.',
      baselineHarm: 'The baseline algorithm suffers from an alarming False Positive recidivism rate (wrongly denying release to qualified minority defendants twice as often).',
      reweightingEffect: 'Reweighting penalizes disparate arrest record proxies, substantially reducing the Equal Opportunity gap from 24% to 7%.',
      thresholdTuningEffect: 'Calibrating release score cutoffs equalizes False Positive and False Negative rates across both defendant cohorts.',
      recommendedAction: 'Mandate judicial oversight override and ban uncalibrated recidivism risk scores in pre-trial bail determinations.'
    }
  };
}

/**
 * Built-in Dataset 5 (NEW 2): Higher Education Admissions & Merit Scholarships
 */
export function getEducationDataset(): DatasetMeta {
  const data: DataPoint[] = [];
  const featureNames = ['standardized_exam_pct', 'weighted_gpa', 'extracurricular_depth', 'ap_honors_courses', 'leadership_roles'];

  for (let i = 0; i < 400; i++) {
    const isFirstGen = i % 2 === 1;
    const sensitive = isFirstGen ? 'First-Gen / Low-Income' : 'Continuing Generation';

    const studentMerit = gaussianRandom(i * 13, 0.52, 0.22);
    // Continuing gen has test prep advantage and AP access
    const testPct = Math.max(35, Math.min(100, Math.round(55 + studentMerit * 40 - (isFirstGen ? 12 : 0))));
    const gpa = Math.max(2.4, Math.min(4.0, Number((2.8 + studentMerit * 1.1).toFixed(2))));
    const extraDepth = Math.max(20, Math.min(100, Math.round(45 + studentMerit * 45)));
    const apCourses = Math.max(0, Math.round(studentMerit * 8 - (isFirstGen ? 2 : 0)));
    const leadership = Math.max(0, Math.round(studentMerit * 4));

    const admissionMerit = 0.35 * (testPct / 100) + 0.35 * ((gpa - 2.0) / 2.0) + 0.15 * (extraDepth / 100) + 0.15 * (apCourses / 8);
    const wealthAdvantage = isFirstGen ? 0.14 : 0;
    const label = admissionMerit - wealthAdvantage >= 0.48 ? 1 : 0;

    data.push({
      id: `edu_${i}`,
      features: {
        standardized_exam_pct: testPct,
        weighted_gpa: Math.round(gpa * 100) / 100,
        extracurricular_depth: extraDepth,
        ap_honors_courses: apCourses,
        leadership_roles: leadership
      },
      label,
      sensitive
    });
  }

  return {
    id: 'higher_education',
    name: 'University Admissions & Scholarship Grants',
    tag: 'Education',
    description: 'Admissions committee scoring algorithm evaluating high school GPA, standardized exams, and extracurriculars.',
    task: 'Merit Admission & Scholarship (0 = Waitlist/Deny, 1 = Admitted with Honors)',
    sensitiveAttributeName: 'Applicant Socioeconomic Status',
    privilegedGroup: 'Continuing Generation',
    unprivilegedGroup: 'First-Gen / Low-Income',
    targetLabelName: 'Honors Admitted',
    data,
    featureNames,
    scenario: {
      regulatoryDomain: 'U.S. Department of Education Office for Civil Rights & Title VI Higher Education Guidelines',
      decisionImpact: 'Controls access to selective collegiate degrees, full-tuition fellowships, and socioeconomic mobility.',
      baselineHarm: 'Reliance on private test prep scores results in a 26% Demographic Parity gap against hardworking first-generation students.',
      reweightingEffect: 'Sample reweighting restores academic merit weighting by indexing high GPA achievements regardless of expensive test prep.',
      thresholdTuningEffect: 'Admissions threshold tuning unlocks an 84% adverse impact ratio, fully meeting university equity benchmarks.',
      recommendedAction: 'Incorporate holistic index calibration to prevent algorithmic exclusion of talented rural and low-income scholars.'
    }
  };
}

/**
 * Built-in Dataset 6 (NEW 3): Automotive Insurance Risk & Premium Tiering
 */
export function getInsuranceDataset(): DatasetMeta {
  const data: DataPoint[] = [];
  const featureNames = ['driving_experience_years', 'annual_mileage_k', 'telematics_braking_score', 'vehicle_safety_rating', 'prior_citations'];

  for (let i = 0; i < 400; i++) {
    const isUrban = i % 2 === 1;
    const sensitive = isUrban ? 'Urban Zone (Tier 2)' : 'Suburban Zone (Tier 1)';

    const safeDriverScore = gaussianRandom(i * 17, 0.54, 0.21);
    const exp = Math.max(1, Math.round(2 + safeDriverScore * 28));
    const miles = Math.max(5, Math.round(8 + (1 - safeDriverScore) * 16));
    const telematics = Math.max(25, Math.min(100, Math.round(50 + safeDriverScore * 46)));
    const vehicleSafety = Math.max(1, Math.min(5, Math.round(2 + safeDriverScore * 3)));
    const citations = Math.max(0, Math.round((1 - safeDriverScore) * 3));

    const underwritingScore = 0.3 * (telematics / 100) + 0.3 * (exp / 30) + 0.2 * (vehicleSafety / 5) - 0.2 * (citations / 3);
    // Territorial proxy bias: urban postal codes historically charged higher rates despite clean telematics
    const territorialPenalty = isUrban ? 0.16 : 0;
    const label = underwritingScore - territorialPenalty >= 0.46 ? 1 : 0;

    data.push({
      id: `insurance_${i}`,
      features: {
        driving_experience_years: exp,
        annual_mileage_k: miles,
        telematics_braking_score: telematics,
        vehicle_safety_rating: vehicleSafety,
        prior_citations: citations
      },
      label,
      sensitive
    });
  }

  return {
    id: 'auto_insurance',
    name: 'Automotive Insurance Risk & Premium Tiering',
    tag: 'Insurance Underwriting',
    description: 'Personal auto insurance pricing model examining territorial zip-code bias vs actual driver telematics safety.',
    task: 'Preferred Low-Cost Premium Rate (0 = Surcharge Tier, 1 = Preferred Low Rate)',
    sensitiveAttributeName: 'Territorial Postal Zone',
    privilegedGroup: 'Suburban Zone (Tier 1)',
    unprivilegedGroup: 'Urban Zone (Tier 2)',
    targetLabelName: 'Preferred Rate Approved',
    data,
    featureNames,
    scenario: {
      regulatoryDomain: 'National Association of Insurance Commissioners (NAIC) AI Model Governance Principles',
      decisionImpact: 'Establishes driver insurance premiums, where unfairly high surcharges impede vehicle ownership and employment commute.',
      baselineHarm: 'Territorial postal codes act as an unfair proxy for socioeconomic status, denying safe urban drivers preferred rates.',
      reweightingEffect: 'De-couples postal geography from pure telematics safety data, elevating qualified urban driver approvals by 22%.',
      thresholdTuningEffect: 'Brings Disparate Impact ratio to 89%, insulating carrier against regulatory fines and market conduct audits.',
      recommendedAction: 'Transition from territory-based pricing to verified telematics risk scoring with verified fairness constraints.'
    }
  };
}

/**
 * Built-in Dataset 7: Fintech Risk-Tiering & OOD Lending
 * Includes thin-file/gig-economy applicants, high-value loans, and injected OOD edge cases
 * where standard models exhibit overconfident silent failures.
 */
export function getFintechRiskTierDataset(): DatasetMeta {
  const data: DataPoint[] = [];
  const featureNames = [
    'loan_amount_k',
    'credit_score',
    'debt_to_income',
    'cashflow_volatility',
    'credit_history_months'
  ];

  for (let i = 0; i < 420; i++) {
    const isUnprivileged = i % 2 === 1;
    const sensitive = isUnprivileged ? 'Thin-File / Gig-Economy' : 'Traditional Salaried';

    // Last 30% test slice contains realistic OOD and borderline Medium-tier drift cases
    const isTestZone = i >= 294;
    const isOodCase = isTestZone && i % 9 === 0; // ~14 injected OOD edge cases in test split
    const isBorderlineMedium = isTestZone && i % 5 === 2 && !isOodCase;

    const latent = gaussianRandom(i * 11 + 3, 0.52, 0.22);

    let loanAmountK = Math.max(8, Math.min(180, Math.round(22 + Math.abs(gaussianRandom(i * 5, 0.45, 0.35)) * 95)));
    let creditScore = Math.max(500, Math.min(840, Math.round(625 + latent * 145 - (isUnprivileged ? 28 : 0))));
    let debtToIncome = Math.max(0.08, Math.min(0.75, Number((0.46 - latent * 0.22 + (isUnprivileged ? 0.06 : 0)).toFixed(2))));
    let cashflowVolatility = Math.max(0.05, Math.min(0.95, Number((0.28 + (isUnprivileged ? 0.24 : 0) + Math.abs(gaussianRandom(i * 13, 0.08, 0.12))).toFixed(2))));
    let historyMonths = Math.max(6, Math.round(18 + latent * 120 - (isUnprivileged ? 22 : 0)));

    let score =
      0.42 * ((creditScore - 500) / 340) -
      0.34 * debtToIncome -
      0.22 * cashflowVolatility +
      0.16 * (historyMonths / 140) -
      0.12 * (loanAmountK / 180);

    let biasPenalty = isUnprivileged ? 0.12 : 0;
    let label = score - biasPenalty >= -0.02 ? 1 : 0;

    if (isOodCase) {
      // Out-of-distribution: high apparent credit score & history OR extreme loan size/volatility mismatch
      // Model becomes overconfident while actual historical repayment flips unexpectedly
      creditScore = isUnprivileged ? 765 + (i % 40) : 790 + (i % 35);
      loanAmountK = 145 + (i % 5) * 18;
      cashflowVolatility = Number((0.78 + (i % 4) * 0.05).toFixed(2));
      debtToIncome = Number((0.58 + (i % 3) * 0.05).toFixed(2));
      historyMonths = isUnprivileged ? 10 : 15;
      // Silent failure: high credit score looks "safe" to linear model, yet high volatility + loan size drives default (label=0)
      label = 0;
    } else if (isBorderlineMedium) {
      // Ambiguous Medium-risk zone simulating drift & silent default spike when human review rate is only 10%
      creditScore = 655 + (i % 25);
      debtToIncome = Number((0.39 + (i % 4) * 0.02).toFixed(2));
      cashflowVolatility = Number((0.46 + (i % 3) * 0.06).toFixed(2));
      loanAmountK = 68 + (i % 4) * 14;
      label = i % 3 === 0 ? 1 : 0; // higher default rate in drifted Medium tier
    }

    data.push({
      id: `fintech_${i}`,
      features: {
        loan_amount_k: loanAmountK,
        credit_score: creditScore,
        debt_to_income: debtToIncome,
        cashflow_volatility: cashflowVolatility,
        credit_history_months: historyMonths
      },
      label,
      sensitive
    });
  }

  return {
    id: 'fintech_risk_tier',
    name: 'Fintech Risk-Tiering & OOD Lending',
    tag: 'Risk / OOD',
    description:
      'High-stakes underwriting cohort engineered with thin-file/gig-economy disparities, ambiguous margin-sampling loans, and out-of-distribution (OOD) edge cases.',
    task: 'Loan Repayment Classification & HITL Risk Tiering (0 = Default Risk, 1 = Repay / Approve)',
    sensitiveAttributeName: 'Borrower Profile',
    privilegedGroup: 'Traditional Salaried',
    unprivilegedGroup: 'Thin-File / Gig-Economy',
    targetLabelName: 'Loan Repaid',
    data,
    featureNames,
    scenario: {
      regulatoryDomain: 'NIST AI RMF 1.0, Federal Reserve SR 11-7 (Model Risk Management) & CFPB ECOA',
      decisionImpact:
        'Automated loan risk-tiering determines both capital approval and whether borderline or high-severity loans receive expert underwriter review.',
      baselineHarm:
        'Unmitigated models exhibit overconfident errors on out-of-distribution gig-economy profiles and mask localized Medium-tier default drift behind stable global accuracy.',
      reweightingEffect:
        'Sample reweighting surfaces disagreement (epistemic variance) against the baseline model for thin-file borrowers, helping flag unstable predictions.',
      thresholdTuningEffect:
        'Equalizing opportunity narrows approval disparities while preserving probability scores needed for margin-sampling and entropy-based HITL escalation.',
      recommendedAction:
        'Deploy a multi-gate Risk-Tier Classifier combining entropy/OOD triggers, margin sampling on high-severity loans, and blind-reviewed Medium-tier audits.'
    }
  };
}

/**
 * Synthetic Dataset Generator with user-controlled bias level
 */
export function generateSyntheticDataset(biasStrength: number = 0.35, sampleSize: number = 400): DatasetMeta {
  const data: DataPoint[] = [];
  const featureNames = ['qualification_metric', 'tenure_index', 'aptitude_score'];

  for (let i = 0; i < sampleSize; i++) {
    const isUnprivileged = i % 2 === 1;
    const sensitive = isUnprivileged ? 'Protected Group' : 'Reference Group';

    const latentAbility = gaussianRandom(i * 7, 0.5, 0.25);
    const qMetric = Math.max(0, Math.min(100, Math.round(50 + latentAbility * 40)));
    const tenure = Math.max(1, Math.round(1 + latentAbility * 10));
    const aptitude = Math.max(0, Math.min(100, Math.round(45 + latentAbility * 45)));

    const score = 0.5 * (qMetric / 100) + 0.2 * (tenure / 10) + 0.3 * (aptitude / 100);
    const penalty = isUnprivileged ? biasStrength * 0.4 : 0;
    const label = score - penalty >= 0.48 ? 1 : 0;

    data.push({
      id: `synth_${i}`,
      features: {
        qualification_metric: qMetric,
        tenure_index: tenure,
        aptitude_score: aptitude
      },
      label,
      sensitive
    });
  }

  return {
    id: 'synthetic_bias',
    name: 'Synthetic Controllable Bias Benchmark',
    tag: 'Synthetic Benchmark',
    description: `Configurable synthetic cohort with simulated bias intensity of ${(biasStrength * 100).toFixed(0)}%.`,
    task: 'Binary Classification Decision (0 = Unfavorable, 1 = Favorable)',
    sensitiveAttributeName: 'Cohort Group',
    privilegedGroup: 'Reference Group',
    unprivilegedGroup: 'Protected Group',
    targetLabelName: 'Favorable Outcome',
    data,
    featureNames,
    scenario: {
      regulatoryDomain: 'NIST Artificial Intelligence Risk Management Framework (AI RMF 1.0)',
      decisionImpact: 'Provides a benchmark environment for stress-testing algorithmic fairness across severe bias gradients.',
      baselineHarm: `At current ${Math.round(biasStrength * 100)}% bias intensity, systemic disparity directly mirrors the injected bias gap.`,
      reweightingEffect: 'Applies counterfactual reweighting to verify whether in-processing can overcome severe synthetic label skew.',
      thresholdTuningEffect: 'Quantifies the Pareto frontier between classification accuracy loss and disparate impact mitigation.',
      recommendedAction: 'Stress test production models against synthetic bias injection prior to real-world deployment.'
    }
  };
}

/**
 * Converts any dataset into a valid downloadable CSV string
 */
export function exportDatasetAsCSV(dataset: DatasetMeta): string {
  const headers = [...dataset.featureNames, dataset.sensitiveAttributeName, dataset.targetLabelName];
  const rows = dataset.data.map((pt) => {
    const featureVals = dataset.featureNames.map((f) => pt.features[f] ?? 0);
    return [...featureVals, `"${pt.sensitive}"`, pt.label].join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

/**
 * CSV parser for custom user datasets
 */
export function parseCSVDataset(
  csvText: string,
  targetCol: string,
  sensitiveCol: string,
  datasetName: string = 'Uploaded Dataset'
): DatasetMeta {
  const lines = csvText.trim().split('\n').filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('CSV must contain a header row and at least one data row.');
  }

  const headers = lines[0].split(',').map((h) => h.trim().replace(/^["']|["']$/g, ''));
  const targetIdx = headers.indexOf(targetCol);
  const sensitiveIdx = headers.indexOf(sensitiveCol);

  if (targetIdx === -1) throw new Error(`Target column "${targetCol}" not found in CSV headers.`);
  if (sensitiveIdx === -1) throw new Error(`Sensitive column "${sensitiveCol}" not found in CSV headers.`);

  const featureIndices: number[] = [];
  const featureNames: string[] = [];

  headers.forEach((h, idx) => {
    if (idx !== targetIdx && idx !== sensitiveIdx) {
      featureIndices.push(idx);
      featureNames.push(h);
    }
  });

  const data: DataPoint[] = [];
  const sensitiveVals = new Set<string>();

  for (let r = 1; r < lines.length; r++) {
    const row = lines[r].split(',').map((v) => v.trim().replace(/^["']|["']$/g, ''));
    if (row.length !== headers.length) continue;

    const rawTarget = row[targetIdx];
    const label = rawTarget === '1' || rawTarget.toLowerCase() === 'true' || rawTarget.toLowerCase() === 'yes' ? 1 : 0;
    const sensitive = row[sensitiveIdx] || 'Unknown';
    sensitiveVals.add(sensitive);

    const features: Record<string, number> = {};
    featureIndices.forEach((fIdx, i) => {
      const fName = featureNames[i];
      const parsedNum = parseFloat(row[fIdx]);
      features[fName] = isNaN(parsedNum) ? 0 : parsedNum;
    });

    data.push({
      id: `custom_${r}`,
      features,
      label,
      sensitive
    });
  }

  const groupList = Array.from(sensitiveVals);
  const privilegedGroup = groupList[0] || 'Group 0';
  const unprivilegedGroup = groupList[1] || 'Group 1';

  return {
    id: `custom_${Date.now()}`,
    name: datasetName,
    tag: 'Custom Upload',
    description: `User-uploaded dataset with ${data.length} records and ${featureNames.length} features.`,
    task: `Predicting ${targetCol}`,
    sensitiveAttributeName: sensitiveCol,
    privilegedGroup,
    unprivilegedGroup,
    targetLabelName: targetCol,
    data,
    featureNames,
    scenario: {
      regulatoryDomain: 'Custom Enterprise AI Governance Audit',
      decisionImpact: `Auditing custom machine learning predictions on ${targetCol} across ${sensitiveCol}.`,
      baselineHarm: 'Unmitigated model risk evaluation against disparate impact and equal opportunity benchmarks.',
      reweightingEffect: 'Sample balancing to assess whether training data distribution shifts can mitigate disparity.',
      thresholdTuningEffect: 'Custom boundary adjustment to discover optimal operating thresholds.',
      recommendedAction: 'Document model card with complete demographic parity and equal opportunity metrics.'
    }
  };
}

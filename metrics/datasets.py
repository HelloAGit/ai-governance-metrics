"""Built-in benchmark dataset generators matching the web platform."""

from __future__ import annotations

import csv
import math
from pathlib import Path
from typing import Any, Callable, Dict, List


def _seeded_random(seed: float) -> float:
    x = math.sin(seed) * 10000.0
    return x - math.floor(x)


def _gaussian_random(seed: int, mean: float = 0.0, stdev: float = 1.0) -> float:
    u1 = _seeded_random(seed * 2 + 1) or 0.0001
    u2 = _seeded_random(seed * 2 + 2)
    z0 = math.sqrt(-2.0 * math.log(u1)) * math.cos(2.0 * math.pi * u2)
    return z0 * stdev + mean


def get_credit_dataset() -> Dict[str, Any]:
    feature_names = ["annual_income_k", "credit_score", "debt_to_income", "employment_years"]
    rows: List[List[float]] = []
    labels: List[int] = []
    sensitive: List[str] = []

    for i in range(400):
        is_unpriv = i % 2 == 1
        group = "Unprivileged (Group B)" if is_unpriv else "Privileged (Group A)"
        q = _gaussian_random(i, 0.5, 0.25)
        income = max(25, round(50 + q * 60 - (10 if is_unpriv else 0)))
        credit = max(480, min(850, round(620 + q * 160 - (30 if is_unpriv else 0))))
        dti = max(0.1, round(0.45 - q * 0.2 + (0.06 if is_unpriv else 0.0), 2))
        emp = max(0, round(q * 12 + 1))

        score = 0.4 * (income / 100) + 0.5 * ((credit - 500) / 300) - 0.3 * dti + 0.1 * (emp / 10)
        label = 1 if (score - (0.18 if is_unpriv else 0.0)) > 0.45 else 0

        rows.append([float(income), float(credit), float(dti), float(emp)])
        labels.append(label)
        sensitive.append(group)

    return {
        "id": "credit_lending",
        "name": "Credit Lending & Loan Underwriting",
        "feature_names": feature_names,
        "sensitive_attribute": "Demographic Group",
        "target_name": "Loan Approved",
        "X": rows,
        "y": labels,
        "sensitive": sensitive,
    }


def get_hiring_dataset() -> Dict[str, Any]:
    feature_names = ["coding_assessment", "system_design_score", "years_experience", "github_contributions"]
    rows: List[List[float]] = []
    labels: List[int] = []
    sensitive: List[str] = []

    for i in range(400):
        is_female = i % 2 == 1
        group = "Female" if is_female else "Male"
        skill = _gaussian_random(i * 3, 0.55, 0.2)
        coding = max(30, min(100, round(50 + skill * 45)))
        design = max(30, min(100, round(48 + skill * 46)))
        exp = max(1, round(1 + skill * 10))
        contrib = max(10, round(skill * 200 + 20))

        merit = 0.4 * (coding / 100) + 0.35 * (design / 100) + 0.15 * (exp / 10) + 0.1 * (contrib / 200)
        label = 1 if (merit - (0.16 if is_female else 0.0)) >= 0.5 else 0

        rows.append([float(coding), float(design), float(exp), float(contrib)])
        labels.append(label)
        sensitive.append(group)

    return {
        "id": "tech_hiring",
        "name": "Tech Resume Screening",
        "feature_names": feature_names,
        "sensitive_attribute": "Candidate Gender",
        "target_name": "Shortlisted",
        "X": rows,
        "y": labels,
        "sensitive": sensitive,
    }


def get_healthcare_dataset() -> Dict[str, Any]:
    feature_names = ["acute_symptom_score", "chronic_comorbidities", "vital_signs_stability", "prior_er_visits"]
    rows: List[List[float]] = []
    labels: List[int] = []
    sensitive: List[str] = []

    for i in range(400):
        is_beta = i % 2 == 1
        group = "Subgroup Beta" if is_beta else "Subgroup Alpha"
        need = _gaussian_random(i * 5, 0.5, 0.22)
        symptoms = max(10, min(100, round(40 + need * 55)))
        comorbid = max(0, round(need * 5))
        vitals = max(20, min(100, round(70 - need * 35)))
        er = max(0, round(need * 4))

        clinical = 0.45 * (symptoms / 100) + 0.3 * (comorbid / 5) - 0.2 * (vitals / 100) + 0.25 * (er / 4)
        label = 1 if (clinical - (0.15 if is_beta else 0.0)) >= 0.4 else 0

        rows.append([float(symptoms), float(comorbid), float(vitals), float(er)])
        labels.append(label)
        sensitive.append(group)

    return {
        "id": "healthcare_triage",
        "name": "Healthcare Care Management Triage",
        "feature_names": feature_names,
        "sensitive_attribute": "Patient Demographic",
        "target_name": "High-Priority Allocated",
        "X": rows,
        "y": labels,
        "sensitive": sensitive,
    }


def get_criminal_justice_dataset() -> Dict[str, Any]:
    feature_names = [
        "prior_felony_count",
        "juvenile_misdemeanors",
        "age_at_arrest",
        "arrests_last_3yrs",
        "community_ties_index",
    ]
    rows: List[List[float]] = []
    labels: List[int] = []
    sensitive: List[str] = []

    for i in range(400):
        is_protected = i % 2 == 1
        group = "Subgroup 1 (Minority)" if is_protected else "Subgroup 0 (Reference)"
        risk = _gaussian_random(i * 11, 0.48, 0.24)
        priors = max(0, round(risk * 8 + (1 if is_protected else 0)))
        juv = max(0, round(risk * 3))
        age = max(18, min(65, round(42 - risk * 22)))
        recent = max(0, round(risk * 4))
        ties = max(10, min(100, round(75 - risk * 40)))

        safety = 0.3 * (1 - priors / 10) + 0.25 * ((age - 18) / 47) + 0.25 * (ties / 100) - 0.2 * (recent / 4)
        label = 1 if (safety - (0.20 if is_protected else 0.0)) >= 0.42 else 0

        rows.append([float(priors), float(juv), float(age), float(recent), float(ties)])
        labels.append(label)
        sensitive.append(group)

    return {
        "id": "criminal_justice",
        "name": "Pre-Trial Recidivism & Risk Scoring",
        "feature_names": feature_names,
        "sensitive_attribute": "Defendant Subgroup",
        "target_name": "Recommended for Release",
        "X": rows,
        "y": labels,
        "sensitive": sensitive,
    }


def get_higher_education_dataset() -> Dict[str, Any]:
    feature_names = [
        "standardized_exam_pct",
        "weighted_gpa",
        "extracurricular_depth",
        "ap_honors_courses",
        "leadership_roles",
    ]
    rows: List[List[float]] = []
    labels: List[int] = []
    sensitive: List[str] = []

    for i in range(400):
        is_first_gen = i % 2 == 1
        group = "First-Gen / Low-Income" if is_first_gen else "Continuing Generation"
        merit = _gaussian_random(i * 13, 0.52, 0.22)
        test_pct = max(35, min(100, round(55 + merit * 40 - (12 if is_first_gen else 0))))
        gpa = max(2.4, min(4.0, round(2.8 + merit * 1.1, 2)))
        extra = max(20, min(100, round(45 + merit * 45)))
        ap = max(0, round(merit * 8 - (2 if is_first_gen else 0)))
        lead = max(0, round(merit * 4))

        score = 0.35 * (test_pct / 100) + 0.35 * ((gpa - 2.0) / 2.0) + 0.15 * (extra / 100) + 0.15 * (ap / 8)
        label = 1 if (score - (0.14 if is_first_gen else 0.0)) >= 0.48 else 0

        rows.append([float(test_pct), float(gpa), float(extra), float(ap), float(lead)])
        labels.append(label)
        sensitive.append(group)

    return {
        "id": "higher_education",
        "name": "University Admissions & Scholarship Grants",
        "feature_names": feature_names,
        "sensitive_attribute": "Applicant Socioeconomic Status",
        "target_name": "Honors Admitted",
        "X": rows,
        "y": labels,
        "sensitive": sensitive,
    }


def get_auto_insurance_dataset() -> Dict[str, Any]:
    feature_names = [
        "driving_experience_years",
        "annual_mileage_k",
        "telematics_braking_score",
        "vehicle_safety_rating",
        "prior_citations",
    ]
    rows: List[List[float]] = []
    labels: List[int] = []
    sensitive: List[str] = []

    for i in range(400):
        is_urban = i % 2 == 1
        group = "Urban Zone (Tier 2)" if is_urban else "Suburban Zone (Tier 1)"
        safe = _gaussian_random(i * 17, 0.54, 0.21)
        exp = max(1, round(2 + safe * 28))
        miles = max(5, round(8 + (1 - safe) * 16))
        telematics = max(25, min(100, round(50 + safe * 46)))
        safety = max(1, min(5, round(2 + safe * 3)))
        citations = max(0, round((1 - safe) * 3))

        score = 0.3 * (telematics / 100) + 0.3 * (exp / 30) + 0.2 * (safety / 5) - 0.2 * (citations / 3)
        label = 1 if (score - (0.16 if is_urban else 0.0)) >= 0.46 else 0

        rows.append([float(exp), float(miles), float(telematics), float(safety), float(citations)])
        labels.append(label)
        sensitive.append(group)

    return {
        "id": "auto_insurance",
        "name": "Automotive Insurance Risk & Premium Tiering",
        "feature_names": feature_names,
        "sensitive_attribute": "Territorial Postal Zone",
        "target_name": "Preferred Rate Approved",
        "X": rows,
        "y": labels,
        "sensitive": sensitive,
    }


def get_fintech_risk_tier_dataset() -> Dict[str, Any]:
    feature_names = [
        "loan_amount_k",
        "credit_score",
        "debt_to_income",
        "cashflow_volatility",
        "credit_history_months",
    ]
    rows: List[List[float]] = []
    labels: List[int] = []
    sensitive: List[str] = []

    for i in range(420):
        is_unpriv = i % 2 == 1
        group = "Thin-File / Gig-Economy" if is_unpriv else "Traditional Salaried"
        is_test_zone = i >= 294
        is_ood = is_test_zone and (i % 9 == 0)
        is_borderline = is_test_zone and (i % 5 == 2) and not is_ood

        latent = _gaussian_random(i * 11 + 3, 0.52, 0.22)
        loan_k = max(8, min(180, round(22 + abs(_gaussian_random(i * 5, 0.45, 0.35)) * 95)))
        credit = max(500, min(840, round(625 + latent * 145 - (28 if is_unpriv else 0))))
        dti = max(0.08, min(0.75, round(0.46 - latent * 0.22 + (0.06 if is_unpriv else 0.0), 2)))
        vol = max(0.05, min(0.95, round(0.28 + (0.24 if is_unpriv else 0.0) + abs(_gaussian_random(i * 13, 0.08, 0.12)), 2)))
        hist = max(6, round(18 + latent * 120 - (22 if is_unpriv else 0)))

        score = (
            0.42 * ((credit - 500) / 340)
            - 0.34 * dti
            - 0.22 * vol
            + 0.16 * (hist / 140)
            - 0.12 * (loan_k / 180)
        )
        label = 1 if (score - (0.12 if is_unpriv else 0.0)) >= -0.02 else 0

        if is_ood:
            credit = (765 + (i % 40)) if is_unpriv else (790 + (i % 35))
            loan_k = 145 + (i % 5) * 18
            vol = round(0.78 + (i % 4) * 0.05, 2)
            dti = round(0.58 + (i % 3) * 0.05, 2)
            hist = 10 if is_unpriv else 15
            label = 0
        elif is_borderline:
            credit = 655 + (i % 25)
            dti = round(0.39 + (i % 4) * 0.02, 2)
            vol = round(0.46 + (i % 3) * 0.06, 2)
            loan_k = 68 + (i % 4) * 14
            label = 1 if (i % 3 == 0) else 0

        rows.append([float(loan_k), float(credit), float(dti), float(vol), float(hist)])
        labels.append(label)
        sensitive.append(group)

    return {
        "id": "fintech_risk_tier",
        "name": "Fintech Risk-Tiering & OOD Lending",
        "feature_names": feature_names,
        "sensitive_attribute": "Borrower Profile",
        "target_name": "Loan Repaid",
        "X": rows,
        "y": labels,
        "sensitive": sensitive,
    }


def generate_synthetic_dataset(bias_strength: float = 0.35, sample_size: int = 400) -> Dict[str, Any]:
    feature_names = ["qualification_metric", "tenure_index", "aptitude_score"]
    rows: List[List[float]] = []
    labels: List[int] = []
    sensitive: List[str] = []

    for i in range(sample_size):
        is_unpriv = i % 2 == 1
        group = "Protected Group" if is_unpriv else "Reference Group"
        ability = _gaussian_random(i * 7, 0.5, 0.25)
        q_metric = max(0, min(100, round(50 + ability * 40)))
        tenure = max(1, round(1 + ability * 10))
        aptitude = max(0, min(100, round(45 + ability * 45)))

        score = 0.5 * (q_metric / 100) + 0.2 * (tenure / 10) + 0.3 * (aptitude / 100)
        label = 1 if (score - (bias_strength * 0.4 if is_unpriv else 0.0)) >= 0.48 else 0

        rows.append([float(q_metric), float(tenure), float(aptitude)])
        labels.append(label)
        sensitive.append(group)

    return {
        "id": "synthetic_bias",
        "name": "Synthetic Controllable Bias Benchmark",
        "feature_names": feature_names,
        "sensitive_attribute": "Cohort Group",
        "target_name": "Favorable Outcome",
        "X": rows,
        "y": labels,
        "sensitive": sensitive,
    }


DATASET_BUILDERS: Dict[str, Callable[[], Dict[str, Any]]] = {
    "credit_lending": get_credit_dataset,
    "tech_hiring": get_hiring_dataset,
    "healthcare_triage": get_healthcare_dataset,
    "criminal_justice": get_criminal_justice_dataset,
    "higher_education": get_higher_education_dataset,
    "auto_insurance": get_auto_insurance_dataset,
    "fintech_risk_tier": get_fintech_risk_tier_dataset,
    "synthetic_bias": generate_synthetic_dataset,
}


def load_dataset(dataset_id: str) -> Dict[str, Any]:
    """Load one of the built-in benchmark datasets by ID."""
    if dataset_id not in DATASET_BUILDERS:
        valid = ", ".join(sorted(DATASET_BUILDERS))
        raise ValueError(f"Unknown dataset '{dataset_id}'. Available: {valid}.")
    return DATASET_BUILDERS[dataset_id]()


def save_dataset_csv(dataset: Dict[str, Any], output_path: str | Path) -> Path:
    """Export a dataset dictionary to CSV format."""
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    headers = [
        *dataset["feature_names"],
        dataset["sensitive_attribute"],
        dataset["target_name"],
    ]
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(headers)
        for row, group, label in zip(dataset["X"], dataset["sensitive"], dataset["y"]):
            writer.writerow([*row, group, label])
    return path

/**
 * Shared JSDoc types for the in-browser dataset (see hydrate.js). Type-only; exports nothing at runtime.
 */

/**
 * @typedef {"On-site" | "Hybrid" | "Remote"} WorkMode
 * @typedef {Record<string, number>} WorkModeCounts
 */

/**
 * @typedef {object} SkillCategoryMeta
 * @property {string} color
 * @property {string} bg
 * @property {string} icon
 * @property {string} description
 */

/**
 * A canonical skill as attached to a job.
 * @typedef {object} SkillRef
 * @property {string} id
 * @property {string} name
 * @property {string} category
 * @property {string} color
 * @property {string} bg
 * @property {string[]} keywords
 */

/**
 * A skill in a company's stack. `from_notes` means the research notes mention it but no active posting does.
 * @typedef {object} CompanySkill
 * @property {string} id
 * @property {string} name
 * @property {string} category
 * @property {string} color
 * @property {number} job_count
 * @property {boolean} from_notes
 */

/**
 * A row of v_jobs_enriched plus the classification and skills hydrate() attaches.
 * @typedef {object} Job
 * @property {number} job_id
 * @property {number} company_id
 * @property {string} company_name
 * @property {string} job_title
 * @property {string} role_classification
 * @property {string} seniority_level
 * @property {string} work_mode
 * @property {string} city
 * @property {string} state
 * @property {string | null} zip_code
 * @property {string} sector
 * @property {string} sub_market_corridor
 * @property {string | null} tech_stack_tags
 * @property {string | null} raw_compensation
 * @property {number | null} annual_min_usd
 * @property {number | null} annual_max_usd
 * @property {number | null} annual_mid_usd
 * @property {string | null} residency_or_radius_rule
 * @property {string | null} posting_status_2026
 * @property {number} is_active  1 open, 0 closed (from v_jobs_enriched)
 * @property {string | null} requisition_id
 * @property {string} source_url
 * @property {string | null} career_portal_url
 * @property {string} [corridor_group_id]
 * @property {string} [corridor_group_name]
 * @property {string} [corridor_short_name]
 * @property {string} [macro_sector_id]
 * @property {string} [macro_sector_name]
 * @property {string} [macro_sector_color]
 * @property {SkillRef[]} canonical_skills
 * @property {string[]} skill_ids
 */

/**
 * A row of `companies` plus the classification, jobs and skills hydrate() attaches.
 * @typedef {object} Company
 * @property {number} company_id
 * @property {string} company_name
 * @property {string | null} parent_or_group
 * @property {string} sector
 * @property {string} sub_market_corridor
 * @property {string | null} notes
 * @property {string | null} ats_platform
 * @property {string | null} career_portal_url
 * @property {number} is_watchlist_only
 * @property {number | null} local_tech_roles_est
 * @property {number | null} total_company_open_roles_2026
 * @property {string} corridor_group_id
 * @property {string} corridor_group_name
 * @property {string} corridor_short_name
 * @property {string} macro_sector_id
 * @property {string} macro_sector_name
 * @property {string} macro_sector_color
 * @property {Job[]} jobs
 * @property {CompanySkill[]} skills
 * @property {string[]} skill_ids
 * @property {number | null} avg_mid_usd
 * @property {number} cataloged_jobs_count
 */

/**
 * @typedef {object} SkillCompany
 * @property {number} company_id
 * @property {string} company_name
 * @property {string} sector
 * @property {string} macro_sector_name
 * @property {string} corridor_short_name
 * @property {number} job_count
 * @property {number | null} local_tech_roles_est
 * @property {number} is_watchlist_only
 * @property {string | null} career_portal_url
 */

/**
 * @typedef {object} CoSkill
 * @property {string} skill_id
 * @property {string} skill_name
 * @property {string} color
 * @property {number} count
 */

/**
 * @typedef {object} Skill
 * @property {string} id
 * @property {string} name
 * @property {string} category
 * @property {string} color
 * @property {string} bg
 * @property {string[]} keywords
 * @property {number} job_count
 * @property {number[]} job_ids
 * @property {number} active_company_count
 * @property {number} total_company_count
 * @property {SkillCompany[]} companies
 * @property {number | null} avg_salary_usd
 * @property {number | null} min_salary_usd
 * @property {number | null} max_salary_usd
 * @property {CoSkill[]} co_occurring_skills
 */

/**
 * @typedef {object} SkillCount
 * @property {string} id
 * @property {string} name
 * @property {string} color
 * @property {number} count
 */

/**
 * @typedef {object} Corridor
 * @property {string} id
 * @property {string} name
 * @property {string} short_name
 * @property {string} state
 * @property {number} map_x
 * @property {number} map_y
 * @property {string} color
 * @property {string} description
 * @property {number} company_count
 * @property {number} job_count
 * @property {number} local_tech_roles_est
 * @property {number | null} avg_salary_usd
 * @property {WorkModeCounts} work_modes
 * @property {SkillCount[]} top_skills
 * @property {Company[]} top_employers
 */

/**
 * @typedef {object} Sector
 * @property {string} id
 * @property {string} name
 * @property {string} color
 * @property {number} company_count
 * @property {number} job_count
 * @property {number} local_tech_roles_est
 * @property {number | null} avg_salary_usd
 * @property {SkillCount[]} top_skills
 * @property {Company[]} companies
 */

/**
 * @typedef {object} Kpis
 * @property {number} total_companies
 * @property {number} active_companies
 * @property {number} watchlist_companies
 * @property {number} total_jobs
 * @property {number} jobs_with_salary
 * @property {number} local_tech_roles_est
 * @property {number} total_company_open_roles
 * @property {number} median_salary_usd
 * @property {number} mean_salary_usd
 * @property {number} min_salary_usd
 * @property {number} max_salary_usd
 * @property {number} total_canonical_skills
 * @property {number} raw_tag_count
 * @property {WorkModeCounts} work_modes
 */

/**
 * @typedef {object} CuratedQuery
 * @property {string} id
 * @property {string} title
 * @property {string} category
 * @property {string} description
 * @property {string} sql
 */

/**
 * Everything the views render, built once from the SQLite DB.
 * @typedef {object} Dataset
 * @property {Kpis} kpis
 * @property {Record<string, SkillCategoryMeta>} skill_categories
 * @property {Skill[]} skills
 * @property {Company[]} companies
 * @property {Job[]} jobs  open postings; every count and match uses these
 * @property {Job[]} closed_jobs  closed postings, shown only with "Show closed"
 * @property {Corridor[]} corridors
 * @property {Sector[]} sectors
 * @property {Record<string, any>[]} benchmarks
 * @property {{salary_by_classification: Record<string, any>[], corridor_workmode_matrix: Record<string, any>[], company_leaderboard: Record<string, any>[]}} views
 * @property {CuratedQuery[]} curated_queries
 */

export {};

// Type declarations for the profile content in `resume.ts`.

export interface Profile {
  name: string
  title: string
  tagline: string
  location: string
  email: string
  links: {
    github: string
    linkedin: string
  }
}

export interface SkillGroup {
  category: string
  items: string[]
}

/** A headline metric shown in the hero credibility strip. */
export interface Stat {
  /** The number/figure, e.g. "8+" or "100k". */
  value: string
  /** Short label under the figure, e.g. "Years of experience". */
  label: string
}

export interface ExperienceItem {
  role: string
  company: string
  /** Short name shown on the home page; the detail page keeps `company`. */
  alias?: string
  location?: string
  period: string
  /** One-line summary of the role, shown on the home page timeline. */
  summary: string
  highlights: string[]
}

export interface AchievementItem {
  name: string
  description: string
}

/** A labelled external link for a project (e.g. a repo or live demo). */
export interface ProjectLink {
  label: string
  url: string
}

export interface ProjectItem {
  name: string
  /** One-line description shown on the home page card. */
  description: string
  tech?: string[]
  /** Optional live/external link (e.g. a deployed demo or repo). */
  url?: string
  /** Related links — repos, live demo, etc. — listed on the detail page. */
  links?: ProjectLink[]
  /** Role played on the project, shown on the detail page. */
  role?: string
  /** When the project was built, shown on the detail page. */
  period?: string
  /** Longer overview paragraph for the detail page. */
  summary?: string
  /** Notable features / contributions listed on the detail page. */
  highlights?: string[]
}

/** A project enriched with a URL slug, used by the detail pages. */
export interface Project extends ProjectItem {
  slug: string
}

export interface EducationItem {
  degree: string
  school: string
  period: string
  gpa?: string
}

export interface Language {
  name: string
  level: string
}

export interface CompanyRole {
  role: string
  period: string
  summary: string
  highlights: string[]
}

export interface Company {
  slug: string
  name: string
  alias?: string
  location?: string
  period: string
  roles: CompanyRole[]
}

/** Which architecture diagram a case study draws. */
export type CaseDiagramKind = 'kernel' | 'gateway' | 'iam' | 'multidb'

/** A design decision and the reason behind it, shown on a case study page. */
export interface CaseDecision {
  title: string
  body: string
}

/** A long-form write-up of one system design, with its own detail page. */
export interface CaseStudy {
  slug: string
  title: string
  /** One line shown on the home page row. */
  summary: string
  /** Where and in what role, e.g. "Tech Lead at Jejakin". Optional. */
  context?: string
  tags: string[]
  diagram: CaseDiagramKind
  /** Why the system was needed. */
  problem: string
  /** How it was designed, one paragraph per entry. */
  approach: string[]
  decisions: CaseDecision[]
  /** What it changed, one point per entry. */
  outcomes: string[]
}

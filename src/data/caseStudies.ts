// Case studies: long-form write-ups of systems Eric designed. Each one has a
// row on the home page and its own page at /case-study/<slug>.
// Fill in `context` (company and role) and real figures in `outcomes` where
// they can be shared.

import type { CaseStudy } from './resume.types'

export const caseStudies: CaseStudy[] = [
  {
    slug: 'kernel-plugin-architecture',
    title: 'Kernel-plugin architecture',
    summary:
      'A small, stable core that loads every feature as a plugin, so new modules ship without touching the core.',
    tags: ['Go', 'Plugin system', 'Clean Architecture'],
    diagram: 'kernel',
    problem:
      'Every new feature was wired straight into one codebase. Modules reached into each other, a change in one place broke another, and every client-specific variation meant another branch in shared code. Releases slowed down because nobody could change one part with confidence.',
    approach: [
      'The system was split into a kernel and plugins. The kernel owns only what every feature needs: startup and shutdown, configuration, logging, the database connection, and an event bus. It knows nothing about the business.',
      'Each feature is a plugin that implements one small interface: register its routes, subscribe to the events it cares about, and declare what it depends on. The kernel loads the enabled plugins at startup in dependency order and gives each one only the services it asked for.',
      'Plugins never import each other. When one needs to react to another, it listens for an event on the bus, so a plugin can be removed or replaced without the others noticing.',
    ],
    decisions: [
      {
        title: 'Compile-time plugins over runtime loading',
        body: 'Plugins are registered in code and built into one binary instead of loaded as shared objects. That keeps type safety and a single deploy artifact, and turning a plugin on or off is still a configuration change.',
      },
      {
        title: 'Events between plugins, not calls',
        body: 'A direct call couples two plugins forever. An event keeps the sender unaware of who listens, which is what lets a client-specific plugin add behaviour without editing shared code.',
      },
      {
        title: 'A deliberately boring kernel',
        body: 'Anything that only some plugins need stays out of the kernel. A small core changes rarely, so the contract every plugin builds on stays stable.',
      },
    ],
    outcomes: [
      'New features ship as new plugins instead of edits to shared code.',
      'Client-specific behaviour lives in its own plugin, switched on per deployment.',
      'Each plugin is tested on its own against the kernel interface.',
    ],
  },
  {
    slug: 'centralized-gateway',
    title: 'Centralized gateway',
    summary:
      'One entry point in front of every service that handles routing, authentication, rate limits and logging in one place.',
    tags: ['API gateway', 'Microservices', 'Observability'],
    diagram: 'gateway',
    problem:
      'Clients called each service directly. Every service repeated its own token checks, CORS rules, rate limits and request logging, each slightly differently. Moving or splitting a service meant updating every client, and tracing one user request across services was guesswork.',
    approach: [
      'A single gateway now sits in front of all services. Clients know one address; the gateway matches each request to a route and forwards it to the right service.',
      'Cross-cutting work runs once, at the edge, as a chain of middleware: authenticate the token, check the caller’s permission for the route, apply rate limits, attach a request ID, and log the request and its timing.',
      'Services sit behind the gateway on the internal network and trust the identity headers it adds, so they can focus on business logic.',
    ],
    decisions: [
      {
        title: 'Routes as configuration',
        body: 'Routes, upstreams and the policies on each route are declared in configuration rather than code, so adding or moving a service is a reviewed config change, not a gateway release.',
      },
      {
        title: 'One request ID end to end',
        body: 'The gateway stamps every request with an ID that each service passes on and logs. A single search then shows a request’s full path through the system.',
      },
      {
        title: 'Keep business logic out',
        body: 'The gateway only routes and enforces policy. Putting domain rules there would turn it into a new monolith that every team has to change.',
      },
    ],
    outcomes: [
      'Authentication, rate limiting and logging are written and fixed once, not per service.',
      'Services can be split, moved or replaced without changing any client.',
      'Every request can be traced across services from one ID.',
    ],
  },
  {
    slug: 'custom-iam',
    title: 'Custom IAM',
    summary:
      'An in-house identity and access service: one login for every internal system, with roles and permissions managed centrally.',
    tags: ['SSO', 'OAuth 2.0', 'RBAC'],
    diagram: 'iam',
    problem:
      'Each internal system kept its own user table and its own idea of roles. Employees juggled separate passwords, joiners waited for accounts in every system, and leavers kept access wherever someone forgot to remove it.',
    approach: [
      'One identity service became the source of truth for who a user is. Every internal application signs users in through it with a standard authorization-code flow, so an employee logs in once and moves between systems without logging in again.',
      'Access is modelled as roles made of permissions, assigned per application. The identity service issues a short-lived signed token carrying the user and their roles; each application verifies the signature locally and checks permissions without calling back on every request.',
      'An admin console lets the people who run each system manage its roles and assignments themselves, and every change is recorded in an audit log.',
    ],
    decisions: [
      {
        title: 'Build it rather than buy it',
        body: 'The existing systems needed roles shaped around the business and had to keep working while they moved over. An in-house service built on open standards fit both, without per-user licence cost.',
      },
      {
        title: 'Standard protocols underneath',
        body: 'Custom where it matters (roles, admin flows), standard where it counts (OAuth 2.0 and signed tokens), so any new application can integrate with an off-the-shelf client library.',
      },
      {
        title: 'Short-lived tokens with refresh',
        body: 'Access tokens expire quickly and are renewed with a refresh token, so disabling a user takes effect within minutes across every system.',
      },
    ],
    outcomes: [
      'One login across internal systems instead of a password per system.',
      'Joiners and leavers are handled in one place, with an audit trail.',
      'New applications get authentication and permissions by integrating once.',
    ],
  },
  {
    slug: 'multidatabase-saas',
    title: 'Multidatabase SaaS',
    summary:
      'One application serving many clients, each with its own database, so every client’s data stays isolated without running a separate deployment per client.',
    tags: ['Multi-tenancy', 'Database per tenant', 'SaaS'],
    diagram: 'multidb',
    problem:
      'Every new client got its own copy of the application: its own server, its own deployment and its own release to keep up to date. Fixes had to be rolled out client by client, versions drifted apart, and onboarding a client meant days of setup. Putting every client into one shared database was not an option either, because clients expected their data kept apart and some asked for their own backups.',
    approach: [
      'One deployment of the application now serves every client, and each client (a tenant) keeps its own database. A small catalog database records each tenant: its domain, its database connection details and its status.',
      'Every request is resolved to a tenant at the edge, from its subdomain or a tenant header. A tenant router looks the tenant up in the catalog, takes a connection from that tenant’s pool and attaches it to the request, so the business code queries “the database” and never handles tenant IDs itself.',
      'Onboarding is automated: provisioning a tenant creates its database, runs every migration and seeds its defaults, then marks the tenant active in the catalog. Schema changes run through a migration runner that applies them tenant by tenant and records each database’s version.',
    ],
    decisions: [
      {
        title: 'A database per tenant over a shared schema',
        body: 'A shared table with a tenant ID column is cheaper, but one missing filter leaks data between clients. Separate databases make isolation the default, and let one client be backed up, restored, moved or deleted on its own.',
      },
      {
        title: 'Tenant resolved once, at the edge',
        body: 'The tenant is decided in one middleware and carried on the request context. Business code cannot pick the wrong database by accident, because it never chooses one.',
      },
      {
        title: 'Lazy, bounded connection pools',
        body: 'Opening a pool for every tenant at startup does not scale. Pools open on a tenant’s first request and idle ones are closed, so the number of open connections follows active tenants, not total tenants.',
      },
      {
        title: 'Migrations that tolerate partial failure',
        body: 'A migration that fails on one tenant stops there and is reported, while the others carry on. Each database records its own schema version, so a rerun picks up exactly where it left off.',
      },
    ],
    outcomes: [
      'One codebase and one release for every client instead of a deployment per client.',
      'A new client is provisioned by one automated step instead of a manual setup.',
      'Each client’s data sits in its own database and can be backed up or restored on its own.',
    ],
  },
]

export function findCaseStudy(slug: string): CaseStudy | undefined {
  return caseStudies.find((c) => c.slug === slug)
}

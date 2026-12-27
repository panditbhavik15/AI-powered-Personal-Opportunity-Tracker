// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

// Local skill catalogue with aliases and learning-path metadata. Everything
// here is deterministic: the same text always yields the same skills.

export type SkillImportance = "high" | "medium" | "low";

export interface SkillCatalogEntry {
  id: string;
  name: string;
  aliases: string[];
  category: string;
  estimatedHours: number;
  focus: string;
}

export const SKILL_CATALOG: SkillCatalogEntry[] = [
  { id: "javascript", name: "JavaScript", aliases: ["javascript", "js", "ecmascript"], category: "Programming", estimatedHours: 24, focus: "syntax, DOM basics, async/await, and modules" },
  { id: "typescript", name: "TypeScript", aliases: ["typescript", "ts"], category: "Programming", estimatedHours: 20, focus: "types, interfaces, generics, and strict mode" },
  { id: "python", name: "Python", aliases: ["python", "py"], category: "Programming", estimatedHours: 24, focus: "data types, functions, virtual environments, and common libraries" },
  { id: "java", name: "Java", aliases: ["java"], category: "Programming", estimatedHours: 30, focus: "OOP, collections, exceptions, and build tools" },
  { id: "cpp", name: "C++", aliases: ["c++", "cpp"], category: "Programming", estimatedHours: 30, focus: "memory, STL, classes, and build tooling" },
  { id: "c", name: "C", aliases: ["c language", "ansi c"], category: "Programming", estimatedHours: 24, focus: "pointers, memory, structs, and compilation" },
  { id: "csharp", name: "C#", aliases: ["c#", "csharp"], category: "Programming", estimatedHours: 28, focus: "types, LINQ, async, and .NET basics" },
  { id: "go", name: "Go", aliases: ["golang", "go language"], category: "Programming", estimatedHours: 18, focus: "goroutines, interfaces, modules, and testing" },
  { id: "rust", name: "Rust", aliases: ["rust"], category: "Programming", estimatedHours: 32, focus: "ownership, borrowing, traits, and cargo" },
  { id: "kotlin", name: "Kotlin", aliases: ["kotlin"], category: "Mobile", estimatedHours: 20, focus: "null safety, coroutines, classes, and Android basics" },
  { id: "swift", name: "Swift", aliases: ["swift"], category: "Mobile", estimatedHours: 22, focus: "optionals, SwiftUI, closures, and Xcode" },
  { id: "html", name: "HTML", aliases: ["html", "html5"], category: "Web", estimatedHours: 10, focus: "semantic elements, forms, accessibility, and document structure" },
  { id: "css", name: "CSS", aliases: ["css", "css3"], category: "Web", estimatedHours: 14, focus: "box model, flexbox, grid, responsive layout, and variables" },
  { id: "react", name: "React", aliases: ["react", "react.js", "reactjs"], category: "Web", estimatedHours: 22, focus: "components, props, state, hooks, and effects" },
  { id: "nextjs", name: "Next.js", aliases: ["next.js", "nextjs"], category: "Web", estimatedHours: 16, focus: "App Router, server components, data fetching, and routing" },
  { id: "nodejs", name: "Node.js", aliases: ["node.js", "nodejs", "node"], category: "Web", estimatedHours: 18, focus: "modules, HTTP servers, streams, and npm scripts" },
  { id: "express", name: "Express", aliases: ["express.js", "expressjs", "express"], category: "Web", estimatedHours: 10, focus: "routes, middleware, error handling, and REST endpoints" },
  { id: "tailwind", name: "Tailwind CSS", aliases: ["tailwind", "tailwindcss", "tailwind css"], category: "Web", estimatedHours: 8, focus: "utility classes, responsive prefixes, and theme tokens" },
  { id: "rest", name: "REST APIs", aliases: ["rest api", "restful api", "restful services", "rest"], category: "Web", estimatedHours: 12, focus: "resources, status codes, authentication, and pagination" },
  { id: "graphql", name: "GraphQL", aliases: ["graphql"], category: "Web", estimatedHours: 14, focus: "schemas, queries, mutations, resolvers, and caching" },
  { id: "sql", name: "SQL", aliases: ["sql", "structured query language"], category: "Data", estimatedHours: 16, focus: "joins, aggregation, indexes, and query plans" },
  { id: "mysql", name: "MySQL", aliases: ["mysql", "mariadb"], category: "Data", estimatedHours: 12, focus: "schema design, transactions, indexes, and migrations" },
  { id: "postgresql", name: "PostgreSQL", aliases: ["postgresql", "postgres"], category: "Data", estimatedHours: 12, focus: "schema design, JSONB queries, indexes, and transactions" },
  { id: "mongodb", name: "MongoDB", aliases: ["mongodb", "mongo"], category: "Data", estimatedHours: 10, focus: "documents, queries, aggregation pipeline, and indexes" },
  { id: "redis", name: "Redis", aliases: ["redis"], category: "Data", estimatedHours: 8, focus: "caching, key expiry, data structures, and persistence" },
  { id: "pandas", name: "Pandas", aliases: ["pandas"], category: "Data", estimatedHours: 14, focus: "DataFrames, cleaning, grouping, merging, and exports" },
  { id: "numpy", name: "NumPy", aliases: ["numpy"], category: "Data", estimatedHours: 8, focus: "arrays, broadcasting, vectorized operations, and statistics" },
  { id: "data-analysis", name: "Data Analysis", aliases: ["data analysis", "data analytics", "analytics"], category: "Data", estimatedHours: 18, focus: "framing questions, cleaning data, summary statistics, and visualization" },
  { id: "excel", name: "Excel", aliases: ["excel", "spreadsheets", "google sheets"], category: "Data", estimatedHours: 8, focus: "formulas, pivot tables, lookups, and charts" },
  { id: "tableau", name: "Tableau", aliases: ["tableau"], category: "Data", estimatedHours: 10, focus: "worksheets, dashboards, calculated fields, and data sources" },
  { id: "powerbi", name: "Power BI", aliases: ["power bi", "powerbi"], category: "Data", estimatedHours: 10, focus: "data models, DAX basics, reports, and dashboards" },
  { id: "machine-learning", name: "Machine Learning", aliases: ["machine learning", "ml"], category: "AI", estimatedHours: 32, focus: "supervised learning, validation, bias/variance, and evaluation metrics" },
  { id: "deep-learning", name: "Deep Learning", aliases: ["deep learning", "neural networks", "neural network"], category: "AI", estimatedHours: 30, focus: "feedforward networks, backpropagation, CNNs, and training loops" },
  { id: "pytorch", name: "PyTorch", aliases: ["pytorch", "torch"], category: "AI", estimatedHours: 18, focus: "tensors, datasets, models, training loops, and evaluation" },
  { id: "tensorflow", name: "TensorFlow", aliases: ["tensorflow", "keras"], category: "AI", estimatedHours: 18, focus: "tensors, layers, training, saved models, and evaluation" },
  { id: "nlp", name: "NLP", aliases: ["nlp", "natural language processing", "llm", "large language models"], category: "AI", estimatedHours: 24, focus: "tokenization, embeddings, text classification, and prompt evaluation" },
  { id: "computer-vision", name: "Computer Vision", aliases: ["computer vision", "opencv", "image processing"], category: "AI", estimatedHours: 24, focus: "image tensors, augmentation, CNNs, detection, and evaluation" },
  { id: "generative-ai", name: "Generative AI", aliases: ["generative ai", "genai", "rag", "retrieval augmented generation"], category: "AI", estimatedHours: 20, focus: "prompting, embeddings, retrieval, evaluation, and guardrails" },
  { id: "git", name: "Git", aliases: ["git", "github", "gitlab"], category: "Tools", estimatedHours: 8, focus: "commits, branches, merges, pull requests, and conflict resolution" },
  { id: "linux", name: "Linux", aliases: ["linux", "unix", "shell scripting", "bash"], category: "Tools", estimatedHours: 14, focus: "files, permissions, processes, package managers, and shell scripts" },
  { id: "docker", name: "Docker", aliases: ["docker", "containers", "containerization"], category: "Cloud & DevOps", estimatedHours: 14, focus: "images, layers, volumes, compose, and networking" },
  { id: "kubernetes", name: "Kubernetes", aliases: ["kubernetes", "k8s"], category: "Cloud & DevOps", estimatedHours: 24, focus: "pods, deployments, services, config maps, and rollouts" },
  { id: "aws", name: "AWS", aliases: ["aws", "amazon web services"], category: "Cloud & DevOps", estimatedHours: 22, focus: "IAM, EC2, S3, Lambda, and basic cost awareness" },
  { id: "azure", name: "Azure", aliases: ["azure"], category: "Cloud & DevOps", estimatedHours: 20, focus: "resource groups, app services, storage, and identity" },
  { id: "gcp", name: "Google Cloud", aliases: ["gcp", "google cloud", "google cloud platform"], category: "Cloud & DevOps", estimatedHours: 20, focus: "projects, compute, storage, IAM, and managed services" },
  { id: "cicd", name: "CI/CD", aliases: ["ci/cd", "continuous integration", "continuous delivery", "github actions"], category: "Cloud & DevOps", estimatedHours: 12, focus: "pipelines, tests, build artifacts, and deployment gates" },
  { id: "devops", name: "DevOps", aliases: ["devops"], category: "Cloud & DevOps", estimatedHours: 20, focus: "automation, monitoring, infrastructure as code, and incident basics" },
  { id: "cybersecurity", name: "Cybersecurity", aliases: ["cybersecurity", "information security", "infosec", "application security"], category: "Security", estimatedHours: 22, focus: "threat basics, OWASP Top 10, authentication, and secure defaults" },
  { id: "networking", name: "Networking", aliases: ["networking", "tcp/ip", "computer networks"], category: "Security", estimatedHours: 16, focus: "OSI layers, DNS, HTTP, routing, and packet analysis" },
  { id: "testing", name: "Software Testing", aliases: ["unit testing", "software testing", "test automation", "vitest", "jest"], category: "Tools", estimatedHours: 12, focus: "unit tests, integration tests, mocking, and coverage" },
  { id: "flutter", name: "Flutter", aliases: ["flutter", "dart"], category: "Mobile", estimatedHours: 20, focus: "widgets, layout, state, navigation, and platform builds" },
  { id: "react-native", name: "React Native", aliases: ["react native"], category: "Mobile", estimatedHours: 18, focus: "native components, navigation, lists, and device APIs" },
  { id: "android", name: "Android Development", aliases: ["android development", "android"], category: "Mobile", estimatedHours: 24, focus: "activities, Jetpack Compose, lifecycle, and data storage" },
  { id: "ios", name: "iOS Development", aliases: ["ios development", "ios"], category: "Mobile", estimatedHours: 24, focus: "SwiftUI views, navigation, state, and networking" },
  { id: "uiux", name: "UI/UX Design", aliases: ["ui/ux", "ui ux", "user experience", "ux design", "ui design"], category: "Design", estimatedHours: 16, focus: "user flows, wireframes, visual hierarchy, and usability testing" },
  { id: "figma", name: "Figma", aliases: ["figma"], category: "Design", estimatedHours: 8, focus: "frames, auto layout, components, and prototypes" },
  { id: "product-management", name: "Product Management", aliases: ["product management", "product manager"], category: "Business", estimatedHours: 16, focus: "problem discovery, prioritization, metrics, and roadmaps" },
  { id: "communication", name: "Communication", aliases: ["communication skills", "written communication", "verbal communication", "communication"], category: "Soft skills", estimatedHours: 8, focus: "clear writing, structured updates, active listening, and presenting" },
  { id: "leadership", name: "Leadership", aliases: ["leadership", "team lead", "leading teams"], category: "Soft skills", estimatedHours: 10, focus: "delegation, feedback, planning, and decision records" },
  { id: "problem-solving", name: "Problem Solving", aliases: ["problem solving", "problem-solving", "analytical skills", "critical thinking"], category: "Soft skills", estimatedHours: 10, focus: "breaking down problems, pattern practice, and explaining trade-offs" },
  { id: "teamwork", name: "Teamwork", aliases: ["teamwork", "collaboration", "cross-functional"], category: "Soft skills", estimatedHours: 6, focus: "code review, pair work, standups, and shared documentation" },
  { id: "spark", name: "Apache Spark", aliases: ["apache spark", "spark", "pyspark"], category: "Data", estimatedHours: 20, focus: "RDDs, DataFrames, transformations, and partitions" },
  { id: "kafka", name: "Kafka", aliases: ["kafka", "apache kafka"], category: "Data", estimatedHours: 14, focus: "topics, producers, consumers, offsets, and delivery guarantees" },
];

const ALIAS_MAP = new Map<string, SkillCatalogEntry>();
for (const entry of SKILL_CATALOG) {
  ALIAS_MAP.set(entry.id, entry);
  for (const alias of entry.aliases) {
    ALIAS_MAP.set(alias.toLowerCase(), entry);
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
}

function aliasRegex(alias: string): RegExp {
  const escaped = escapeRegex(alias);
  const left = /^[a-z0-9]/i.test(alias) ? "(?<![a-z0-9+#])" : "";
  const right = /[a-z0-9]$/i.test(alias) ? "(?![a-z0-9+#])" : "";
  return new RegExp(`${left}${escaped}${right}`, "i");
}

/** Returns the catalogue entry for a skill name or alias, if known. */
export function findCatalogSkill(value: string): SkillCatalogEntry | null {
  return ALIAS_MAP.get(value.trim().toLowerCase()) ?? null;
}

/** Stable key used to compare skills across profile, resume, and listings. */
export function canonicalSkillKey(value: string): string {
  const entry = findCatalogSkill(value);
  if (entry) return entry.id;
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Human-friendly canonical name for a skill value. */
export function canonicalSkillName(value: string): string {
  return findCatalogSkill(value)?.name ?? value.trim();
}

/** Deduplicates a skill list by canonical key, keeping first spelling. */
export function normalizeSkillList(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of values) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = canonicalSkillKey(trimmed);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export interface DetectedSkill {
  entry: SkillCatalogEntry;
  name: string;
  index: number;
}

/** Finds every catalogue skill mentioned in the text, in mention order. */
export function findSkillsInText(text: string): DetectedSkill[] {
  const haystack = text ?? "";
  if (!haystack.trim()) return [];
  const found: DetectedSkill[] = [];
  for (const entry of SKILL_CATALOG) {
    let earliest: number | null = null;
    for (const alias of [entry.id, entry.name, ...entry.aliases]) {
      const match = aliasRegex(alias).exec(haystack);
      if (match && (earliest === null || match.index < earliest)) {
        earliest = match.index;
      }
    }
    if (earliest !== null) {
      found.push({ entry, name: entry.name, index: earliest });
    }
  }
  return found.sort((a, b) => a.index - b.index);
}

/** Learning path steps for a skill. */
export function learningStepsFor(entry: SkillCatalogEntry): string[] {
  return [
    `Review ${entry.name} fundamentals: ${entry.focus}.`,
    `Build one small project that uses ${entry.name} and add it to your resume projects.`,
    `Practice 5 interview-style questions or exercises on ${entry.name} and note your answers.`,
  ];
}

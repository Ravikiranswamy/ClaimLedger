// Development-only mock backend that mirrors the REAL API shapes. All data is synthetic (Nexora).
// Delete this file and set VITE_USE_MOCK=false to use the live backend.
import type { ActionType, AuditEntry, AuthorityEngineConfig, Campaign, CampaignRequest, CampaignValidationResult, Claim, ContentType, DepartmentItem, Evidence, GovernanceInsights, KnowledgeDoc, LoginResponse, OrganisationProfile, PreFlightRequest, PreFlightResponse, Submission, User } from '../types'
import { DEPARTMENTS } from '../types'
import { ApiError, type Api, type RegisterRequest } from './types'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const [MKT, SALES] = [DEPARTMENTS[0], DEPARTMENTS[1]]

export const DEFAULT_NEXORA_ORG_ID = 'a1b2c3d4-0000-0000-0000-000000000001'
let currentOrgId = DEFAULT_NEXORA_ORG_ID

const USERS: (User & { password: string })[] = [
  { id: 'u1', fullName: 'Asha Rao', email: 'admin@nexora.com', role: 'ADMIN', departmentId: null, departmentName: null, isActive: true, canApproveKnowledge: true, organisationId: DEFAULT_NEXORA_ORG_ID, createdAt: '2026-01-01T00:00:00Z', password: 'Demo@1234' },
  { id: 'u2', fullName: 'Kiran Mehta', email: 'creator@nexora.com', role: 'CREATOR', departmentId: MKT.id, departmentName: 'Marketing', isActive: true, canApproveKnowledge: false, organisationId: DEFAULT_NEXORA_ORG_ID, createdAt: '2026-02-15T00:00:00Z', password: 'Demo@1234' },
  { id: 'u3', fullName: 'Priya Nair', email: 'manager@nexora.com', role: 'DEPT_MANAGER', departmentId: MKT.id, departmentName: 'Marketing', isActive: true, canApproveKnowledge: false, organisationId: DEFAULT_NEXORA_ORG_ID, createdAt: '2026-01-20T00:00:00Z', password: 'Demo@1234' },
  { id: 'u4', fullName: 'Dev Sharma', email: 'reviewer@nexora.com', role: 'REVIEWER', departmentId: null, departmentName: null, isActive: true, canApproveKnowledge: true, organisationId: DEFAULT_NEXORA_ORG_ID, createdAt: '2026-01-10T00:00:00Z', password: 'Demo@1234' },
  { id: 'u5', fullName: 'Ravikiran Swamy', email: 'ravikiranswamy550@gmail.com', role: 'ADMIN', departmentId: null, departmentName: null, isActive: true, canApproveKnowledge: true, organisationId: DEFAULT_NEXORA_ORG_ID, createdAt: '2026-01-01T00:00:00Z', password: 'Demo@1234' },
]

let orgProfile: OrganisationProfile = {
  id: DEFAULT_NEXORA_ORG_ID,
  name: 'Nexora Technologies',
  slug: 'nexora',
  description: 'Enterprise brand truth, automated claim verification, and continuous guideline governance platform.',
  website: 'https://nexora.tech',
  contactEmail: 'governance@nexora.tech',
  createdAt: '2026-01-01T00:00:00Z',
}

let mockDepartments: DepartmentItem[] = [
  { id: 'd0000001-0000-0000-0000-000000000001', name: 'Marketing', code: 'MKT', description: 'Brand campaigns, PR, social media, and digital advertisements.', isActive: true, userCount: 2, documentCount: 4 },
  { id: 'd0000002-0000-0000-0000-000000000002', name: 'Sales', code: 'SLS', description: 'Commercial proposals, sales decks, customer quotes, and collateral.', isActive: true, userCount: 1, documentCount: 2 },
  { id: 'd0000003-0000-0000-0000-000000000003', name: 'Human Resources', code: 'HR', description: 'Talent recruitment, employee policies, and regional compensation.', isActive: true, userCount: 1, documentCount: 2 },
]

const mockOrganisations = new Map<string, OrganisationProfile>()
mockOrganisations.set(DEFAULT_NEXORA_ORG_ID, orgProfile)

const mockOrgDepartments = new Map<string, DepartmentItem[]>()
mockOrgDepartments.set(DEFAULT_NEXORA_ORG_ID, mockDepartments)

const mockOrgAudits = new Map<string, AuditEntry[]>()

let mockAuthorityRules: AuthorityEngineConfig = {
  requireExplicitApproval: true,
  strictDateValidity: true,
  allowScopedTier2Exceptions: true,
  tier1OverridesSubordinate: true,
  flagNumericContradictions: true,
}

// ─── Campaign Governance Mock Data ────────────────────────────────────────────
// DIWALI_SPECIAL: active campaign that legitimately allows ₹799 for Nexora Pro
// SUMMER_FLASH_2025: expired campaign — referenced submissions get a VIOLATION
let mockCampaigns: Campaign[] = [
  {
    id: 'cam-diwali-2026',
    code: 'DIWALI_SPECIAL',
    name: 'Diwali Festive 2026',
    description: 'Authorised seasonal discount for Diwali 2026. Allows Nexora Pro at ₹799/user/month during the festive window.',
    organisationId: DEFAULT_NEXORA_ORG_ID,
    departmentId: undefined,
    allowedProductScope: 'Nexora Pro',
    allowedDiscountPrice: '₹799',
    startDate: '2026-10-01',
    endDate: '2026-12-31',
    isApproved: true,
    createdBy: 'u1',
    createdAt: '2026-09-15T10:00:00Z',
    isActive: true,
    isExpired: false,
    governanceNote: 'ACTIVE: Campaign exception window is open. Authorised discount: ₹799 for Nexora Pro.',
  },
  {
    id: 'cam-summer-2025',
    code: 'SUMMER_FLASH_2025',
    name: 'Summer Flash Sale 2025 (Expired)',
    description: 'Short-term summer flash sale — now expired.',
    organisationId: DEFAULT_NEXORA_ORG_ID,
    departmentId: undefined,
    allowedProductScope: 'Nexora Pro',
    allowedDiscountPrice: '₹699',
    startDate: '2025-05-01',
    endDate: '2025-06-30',
    isApproved: true,
    createdBy: 'u1',
    createdAt: '2025-04-20T09:00:00Z',
    isActive: false,
    isExpired: true,
    governanceNote: "EXPIRED: This campaign's exception window has closed. It no longer applies to new submissions.",
  },
]

let currentUserId: string | null = null
let seq = 100
const subs = new Map<string, Submission>()
const audits = new Map<string, AuditEntry[]>()

// Seed canonical Nexora submissions so Admin and Reviewers always have live data
const SEED_SUB_1_ID = '8a8c985f-f0a4-48d1-aab6-857df2933431'
const SEED_SUB_2_ID = '5cdb154d-26a7-4d37-af36-a742d37ac163'
const SEED_SUB_3_ID = 'a839d9ad-2758-4695-bd64-3ff3166953db'
const SEED_SUB_4_ID = 'b457e102-1234-4567-8901-abcdef123456'
const SEED_SUB_5_ID = 'c789f203-5678-4321-9876-fedcba654321'

subs.set(SEED_SUB_1_ID, {
  id: SEED_SUB_1_ID,
  title: 'Nexora Pro Q4 Promotional Campaign',
  content: 'Nexora Pro costs ₹999 per month and delivers 99.99% uptime with enterprise governance.',
  contentType: 'TEXT',
  departmentId: MKT.id,
  departmentName: 'Marketing',
  submittedBy: 'u2',
  submittedByName: 'Kiran Mehta',
  status: 'VERIFIED',
  revisionNumber: 1,
  createdAt: '2026-11-08T07:00:25Z',
  claims: [
    {
      id: 'c-seed-1',
      claimText: '₹999 per month',
      claimType: 'PRICE',
      verificationStatus: 'VERIFIED',
      explanation: 'Matches the current approved Nexora Pro price in Product Master Catalogue v4.2.',
      suggestedCorrection: null,
      aiConfidence: 0.98,
      evidence: evidenceFor('c-seed-1'),
    },
  ],
})

subs.set(SEED_SUB_2_ID, {
  id: SEED_SUB_2_ID,
  title: 'Nexora Pro Social Campaign Q4',
  content: 'Scale your organisation with Nexora Pro at ₹999 per month with full compliance.',
  contentType: 'TEXT',
  departmentId: MKT.id,
  departmentName: 'Marketing',
  submittedBy: 'u2',
  submittedByName: 'Kiran Mehta',
  status: 'APPROVED',
  revisionNumber: 2,
  createdAt: '2026-11-08T07:27:48Z',
  claims: [
    {
      id: 'c-seed-2',
      claimText: '₹999 per month',
      claimType: 'PRICE',
      verificationStatus: 'VERIFIED',
      explanation: 'Grounded in Tier 1 Product Master Catalogue.',
      suggestedCorrection: null,
      aiConfidence: 0.99,
      evidence: evidenceFor('c-seed-2'),
    },
  ],
})

subs.set(SEED_SUB_3_ID, {
  id: SEED_SUB_3_ID,
  title: 'Nexora Pro Q4 Price Validation Test',
  content: 'Great news! Nexora Pro starts at ₹799 per month. It is the fastest platform around.',
  contentType: 'TEXT',
  departmentId: MKT.id,
  departmentName: 'Marketing',
  submittedBy: 'u2',
  submittedByName: 'Kiran Mehta',
  status: 'FLAGGED',
  revisionNumber: 1,
  createdAt: '2026-11-08T07:03:56Z',
  claims: [
    {
      id: 'c-seed-3a',
      claimText: '₹799 per month',
      claimType: 'PRICE',
      verificationStatus: 'VIOLATION',
      explanation: 'The approved Nexora Pro price is ₹999/month in Product Master Catalogue v4.2 (Tier 1). The ₹799/month quote comes from an outdated superseded brochure (Tier 3).',
      suggestedCorrection: '₹999 per month',
      aiConfidence: 0.97,
      evidence: evidenceFor('c-seed-3a'),
    },
    {
      id: 'c-seed-3b',
      claimText: 'fastest',
      claimType: 'PROMOTION',
      verificationStatus: 'UNVERIFIED',
      explanation: 'No approved brand guideline or technical benchmark supports this superlative promotional statement.',
      suggestedCorrection: null,
      aiConfidence: 0.72,
      evidence: [],
    },
  ],
})

subs.set(SEED_SUB_4_ID, {
  id: SEED_SUB_4_ID,
  title: 'Nexora Enterprise Proposal – APAC Expansion',
  content: 'Nexora Enterprise is offered at ₹899 per user per month for regional sales teams.',
  contentType: 'TEXT',
  departmentId: SALES.id,
  departmentName: 'Sales',
  submittedBy: 'u2',
  submittedByName: 'Kiran Mehta',
  status: 'CHANGES_REQUESTED',
  revisionNumber: 1,
  createdAt: '2026-11-07T14:15:00Z',
  claims: [
    {
      id: 'c-seed-4',
      claimText: '₹899 per user per month',
      claimType: 'PRICE',
      verificationStatus: 'VIOLATION',
      explanation: 'Sales proposal Tier 2 reference does not override Master Tier 1 without executive exception approval.',
      suggestedCorrection: '₹999 per user per month',
      aiConfidence: 0.91,
      evidence: evidenceFor('c-seed-4'),
    },
  ],
})

subs.set(SEED_SUB_5_ID, {
  id: SEED_SUB_5_ID,
  title: 'Nexora Global Talent Acquisition Brochure',
  content: 'Nexora guarantees 100% remote compensation parity across all hiring regions worldwide.',
  contentType: 'TEXT',
  departmentId: DEPARTMENTS[2].id,
  departmentName: 'HR',
  submittedBy: 'u2',
  submittedByName: 'Kiran Mehta',
  status: 'REJECTED',
  revisionNumber: 1,
  createdAt: '2026-11-06T10:30:00Z',
  claims: [
    {
      id: 'c-seed-5',
      claimText: 'guarantees 100% remote compensation parity',
      claimType: 'FACTUAL',
      verificationStatus: 'VIOLATION',
      explanation: 'Directly violates Nexora Regional Compensation Policy v2.0 requiring cost-of-living adjustments.',
      suggestedCorrection: 'competitive, region-adjusted remote compensation',
      aiConfidence: 0.95,
      evidence: [],
    },
  ],
})

// Seed audit logs
audits.set(SEED_SUB_1_ID, [
  { id: 'a1', submissionId: SEED_SUB_1_ID, actorName: 'Kiran Mehta', actorEmail: 'creator@nexora.com', actorRole: 'CREATOR', action: 'SUBMITTED', comment: 'Initial campaign draft submitted for checking', createdAt: '2026-11-08T07:00:25Z' },
  { id: 'a2', submissionId: SEED_SUB_1_ID, actorName: 'ClaimLedger AI', actorEmail: 'system@claimledger.internal', actorRole: 'SYSTEM', action: 'ANALYZED', comment: '1 claim verified against Tier 1 Product Master Catalogue v4.2', createdAt: '2026-11-08T07:00:28Z' },
])

audits.set(SEED_SUB_2_ID, [
  { id: 'a3', submissionId: SEED_SUB_2_ID, actorName: 'Kiran Mehta', actorEmail: 'creator@nexora.com', actorRole: 'CREATOR', action: 'SUBMITTED', comment: 'Initial submission created', createdAt: '2026-11-08T06:30:00Z' },
  { id: 'a4', submissionId: SEED_SUB_2_ID, actorName: 'Kiran Mehta', actorEmail: 'creator@nexora.com', actorRole: 'CREATOR', action: 'CREATOR_REVISED', comment: 'Updated outdated price to ₹999 as recommended by evidence', createdAt: '2026-11-08T07:15:00Z' },
  { id: 'a5', submissionId: SEED_SUB_2_ID, actorName: 'Dev Sharma', actorEmail: 'reviewer@nexora.com', actorRole: 'REVIEWER', action: 'REVIEWER_APPROVED', comment: 'Verified against Master Catalogue v4.2. Approved for Q4 publication.', createdAt: '2026-11-08T07:27:48Z' },
])

audits.set(SEED_SUB_3_ID, [
  { id: 'a6', submissionId: SEED_SUB_3_ID, actorName: 'Kiran Mehta', actorEmail: 'creator@nexora.com', actorRole: 'CREATOR', action: 'SUBMITTED', comment: 'Test submission with outdated price', createdAt: '2026-11-08T07:03:56Z' },
  { id: 'a7', submissionId: SEED_SUB_3_ID, actorName: 'ClaimLedger AI', actorEmail: 'system@claimledger.internal', actorRole: 'SYSTEM', action: 'ANALYZED', comment: '2 claims checked: 1 VIOLATION, 1 UNVERIFIED', createdAt: '2026-11-08T07:04:00Z' },
])

audits.set(SEED_SUB_4_ID, [
  { id: 'a8', submissionId: SEED_SUB_4_ID, actorName: 'Kiran Mehta', actorEmail: 'creator@nexora.com', actorRole: 'CREATOR', action: 'SUBMITTED', comment: 'Enterprise proposal draft', createdAt: '2026-11-07T14:15:00Z' },
  { id: 'a9', submissionId: SEED_SUB_4_ID, actorName: 'Dev Sharma', actorEmail: 'reviewer@nexora.com', actorRole: 'REVIEWER', action: 'REVIEWER_CHANGES_REQUESTED', comment: 'Please attach executive exception approval for the ₹899 rate or revise to standard ₹999.', createdAt: '2026-11-07T15:00:00Z' },
])

audits.set(SEED_SUB_5_ID, [
  { id: 'a10', submissionId: SEED_SUB_5_ID, actorName: 'Kiran Mehta', actorEmail: 'creator@nexora.com', actorRole: 'CREATOR', action: 'SUBMITTED', comment: 'Recruitment brochure copy', createdAt: '2026-11-06T10:30:00Z' },
  { id: 'a11', submissionId: SEED_SUB_5_ID, actorName: 'Dev Sharma', actorEmail: 'reviewer@nexora.com', actorRole: 'REVIEWER', action: 'REVIEWER_REJECTED', comment: 'Violates regional compensation policy. Cannot publish unapproved wage parity promises.', createdAt: '2026-11-06T11:20:00Z' },
])

const strip = ({ password, ...u }: User & { password: string }): User => { void password; return u }
const deptName = (id?: string | null) => {
  const depts = mockOrgDepartments.get(currentOrgId) ?? DEPARTMENTS
  return depts.find((d) => d.id === id)?.name ?? null
}

function log(id: string, actor: User, action: ActionType, comment?: string) {
  const list = audits.get(id) ?? []
  list.push({ id: `a${seq++}`, submissionId: id, actorName: actor.fullName, actorEmail: actor.email, actorRole: actor.role, action, comment, createdAt: new Date().toISOString() })
  audits.set(id, list)
}

function evidenceFor(claimId: string): Evidence[] {
  return [
    { id: `${claimId}-e1`, documentName: 'Product_Master_Catalogue_v4.2.pdf', authorityTier: 'TIER_1', authoritative: true, pageNumber: 1,
      excerpt: 'The authoritative enterprise subscription price for Nexora Pro is ₹999 per month (or billed annually). Guaranteed 99.9% uptime SLA.' },
    { id: `${claimId}-e2`, documentName: 'Nexora_Sales_Proposal_v2.pdf', authorityTier: 'TIER_2', authoritative: false, pageNumber: 1,
      excerpt: 'Authorized Tier 2 exception specifically negotiated for Acme Corp: approved deal price is ₹899 per user per month (min 100 seats).' },
    { id: `${claimId}-e3`, documentName: 'Nexora_Old_Brochure_v1.pdf', authorityTier: 'TIER_3', authoritative: false, pageNumber: 1,
      excerpt: 'Introductory promotional launch rate is ₹799 per month. (Superseded by Product Master Catalogue v4.2).' },
  ]
}

function analyse(
  content: string,
  type: ContentType = 'TEXT',
  file?: File,
  title: string = '',
  campaignCode?: string
): { claims: Claim[]; status: Submission['status'] } {
  const claims: Claim[] = []

  // Check if current organisation has approved documents
  const hasApprovedDocs = MOCK_DOCS.some(
    (d) => (d.organisationId ?? DEFAULT_NEXORA_ORG_ID) === currentOrgId && d.approvalStatus === 'APPROVED'
  )

  const approvedVisualDocs = MOCK_DOCS.filter(
    (d) =>
      (d.organisationId ?? DEFAULT_NEXORA_ORG_ID) === currentOrgId &&
      d.category === 'ASSETS' &&
      d.approvalStatus === 'APPROVED'
  )

  const fullContext = `${file?.name || ''} ${title} ${content}`.toLowerCase()

  // 0. Campaign Governance Analysis
  if (campaignCode && campaignCode.trim()) {
    const code = campaignCode.trim().toUpperCase()
    if (code === 'DIWALI_SPECIAL') {
      claims.push({
        id: `c${seq++}`,
        claimText: `Campaign exception referenced: '${code}'`,
        claimType: 'PROMOTION',
        verificationStatus: 'VERIFIED',
        explanation: `Campaign '${code}' is active and approved (2026-10-01 → 2026-12-31). Authorised promotional discount of ₹799 applies to Nexora Pro during the festive window.`,
        suggestedCorrection: null,
        aiConfidence: 1.0,
        evidence: [
          {
            id: `c${seq++}-e1`,
            documentName: 'Product_Master_Catalogue_v4.2.pdf',
            authorityTier: 'TIER_1',
            authoritative: true,
            pageNumber: 1,
            excerpt: `Campaign Exception Registry: '${code}' approved by Department Manager. Valid discount price: ₹799/month during active promotional window.`,
          },
        ],
      })
    } else if (code === 'SUMMER_FLASH_2025') {
      claims.push({
        id: `c${seq++}`,
        claimText: `Campaign exception referenced: '${code}'`,
        claimType: 'PROMOTION',
        verificationStatus: 'VIOLATION',
        explanation: `Campaign '${code}' expired on 2025-06-30. Temporal governance rule: expired campaigns cannot be used to justify non-standard pricing.`,
        suggestedCorrection: 'Remove the expired campaign reference and use standard pricing (₹999/user/month).',
        aiConfidence: 1.0,
        evidence: [
          {
            id: `c${seq++}-e1`,
            documentName: 'Product_Master_Catalogue_v4.2.pdf',
            authorityTier: 'TIER_1',
            authoritative: true,
            pageNumber: 1,
            excerpt: 'Expired promotional schemes are void. All customer-facing materials must default to standard Tier 1 pricing.',
          },
        ],
      })
    } else {
      claims.push({
        id: `c${seq++}`,
        claimText: `Campaign exception referenced: '${code}'`,
        claimType: 'PROMOTION',
        verificationStatus: 'VIOLATION',
        explanation: `Campaign code '${code}' is not registered or approved in the Campaign Governance registry. Campaign governance rule: creators cannot self-declare promotional pricing exceptions.`,
        suggestedCorrection: 'Use an approved active campaign code (e.g. DIWALI_SPECIAL) or remove the campaign reference.',
        aiConfidence: 1.0,
        evidence: [
          {
            id: `c${seq++}-e1`,
            documentName: 'Product_Master_Catalogue_v4.2.pdf',
            authorityTier: 'TIER_1',
            authoritative: true,
            pageNumber: 1,
            excerpt: 'Pricing exceptions must be registered and verified in the campaign governance registry prior to submission.',
          },
        ],
      })
    }
  }

  // 0. Visual Brand Analysis for Image content
  if (type === 'IMAGE') {
    if (approvedVisualDocs.length === 0) {
      claims.push({
        id: `c${seq++}`,
        claimText: 'Visual Brand Identity & Palette Verification',
        claimType: 'VISUAL_BRAND',
        verificationStatus: 'UNVERIFIED',
        explanation:
          'No approved visual reference assets, logos, or color guidelines are currently active for this organisation in the Knowledge Base. Visual brand compliance could not be verified.',
        suggestedCorrection:
          'Upload official brand color palettes and logo specifications under the ASSETS category in the Knowledge Base and obtain Admin approval.',
        aiConfidence: 0.95,
        evidence: [],
      })
    } else {
      const isExternalBrand = /google|amazon|apple|microsoft|meta|unapproved|competitor|external|dummy|fake/i.test(
        fullContext
      )
      const isApprovedNexoraLogo = /nexora|emblem|approved|official|primary/i.test(fullContext)
      const isOffBrandColor = /pink|neon|ff1493|google|yellow|red|purple|orange/i.test(fullContext)

      // Logo / Brand Mark Check
      if (isExternalBrand || !isApprovedNexoraLogo) {
        const detectedBrand = /google/i.test(fullContext)
          ? 'Google'
          : /amazon/i.test(fullContext)
            ? 'Amazon'
            : /apple/i.test(fullContext)
              ? 'Apple'
              : 'Unapproved Visual Mark'
        claims.push({
          id: `c${seq++}`,
          claimText: `Official Brand Identity: Unapproved Logo / Third-Party Mark (${detectedBrand})`,
          claimType: 'VISUAL_BRAND',
          verificationStatus: 'VIOLATION',
          explanation: `The submitted visual asset features unapproved external branding ("${detectedBrand}") that contradicts the official brand visual identity guidelines in the Knowledge Base. Only approved company marks and emblems may be displayed in campaign collateral.`,
          suggestedCorrection:
            'Replace external logo with the official approved company logo mark with standard clear space.',
          aiConfidence: 0.96,
          evidence: [
            {
              id: `c${seq++}-e1`,
              documentName: approvedVisualDocs[0]?.name || 'Nexora_Official_Visual_Brand_Assets_v2.0.pdf',
              authorityTier: approvedVisualDocs[0]?.authorityTier || 'TIER_1',
              authoritative: true,
              pageNumber: 1,
              excerpt:
                'Brand Guidelines - Section 1.2: Official Logo Placement: Every public promotional banner, social graphic, and digital ad must include the approved company logo mark with minimum clear space. Unapproved third-party or competitor logos are strictly prohibited.',
            },
          ],
        })
      } else {
        claims.push({
          id: `c${seq++}`,
          claimText: 'Official Brand Identity: Logo Usage & Clear Space',
          claimType: 'VISUAL_BRAND',
          verificationStatus: 'VERIFIED',
          explanation:
            'Visual asset displays the official primary company mark with required clear space and isolation margins.',
          suggestedCorrection: null,
          aiConfidence: 0.98,
          evidence: [
            {
              id: `c${seq++}-e1`,
              documentName: approvedVisualDocs[0]?.name || 'Nexora_Official_Visual_Brand_Assets_v2.0.pdf',
              authorityTier: approvedVisualDocs[0]?.authorityTier || 'TIER_1',
              authoritative: true,
              pageNumber: 1,
              excerpt:
                'Brand Guidelines - Section 1.2: Official Logo Placement: Official primary logo mark verified with clear space adherence.',
            },
          ],
        })
      }

      // Brand Color Palette Check
      if (isOffBrandColor || isExternalBrand || !isApprovedNexoraLogo) {
        const detectedHex = /pink|neon|ff1493/i.test(fullContext)
          ? '#FF1493'
          : /google/i.test(fullContext)
            ? '#EA4335'
            : /amazon/i.test(fullContext)
              ? '#FF9900'
              : '#E2E8F0'
        claims.push({
          id: `c${seq++}`,
          claimText: `Brand Colour Palette Compliance: Off-Brand Color (${detectedHex})`,
          claimType: 'VISUAL_BRAND',
          verificationStatus: 'VIOLATION',
          explanation: `Dominant color cluster (${detectedHex}) in marketing promotional graphic diverges from approved corporate palette (#0A1F36 Primary Navy, #0F766E Teal, #5EEAD4 Soft Teal). Promotional graphics must adhere to approved brand hues.`,
          suggestedCorrection:
            'Re-export marketing graphics using official corporate primary navy (#0A1F36) and dark teal (#0F766E).',
          aiConfidence: 0.94,
          evidence: [
            {
              id: `c${seq++}-e2`,
              documentName: approvedVisualDocs[0]?.name || 'Nexora_Official_Visual_Brand_Assets_v2.0.pdf',
              authorityTier: approvedVisualDocs[0]?.authorityTier || 'TIER_1',
              authoritative: true,
              pageNumber: 1,
              excerpt:
                'Nexora Corporate Brand Palette: Primary Navy (#0A1F36), Dark Teal (#0F766E), Light Teal Accent (#5EEAD4). Unapproved neon and off-palette hues are strictly disallowed in customer-facing collateral.',
            },
          ],
        })
      } else {
        claims.push({
          id: `c${seq++}`,
          claimText: 'Brand Colour Palette Compliance: Approved Colors (#0A1F36, #0F766E)',
          claimType: 'VISUAL_BRAND',
          verificationStatus: 'VERIFIED',
          explanation:
            'Dominant colors in the graphic conform to the approved corporate brand palette (#0A1F36 Primary Navy, #0F766E Teal).',
          suggestedCorrection: null,
          aiConfidence: 0.95,
          evidence: [
            {
              id: `c${seq++}-e2`,
              documentName: approvedVisualDocs[0]?.name || 'Nexora_Official_Visual_Brand_Assets_v2.0.pdf',
              authorityTier: approvedVisualDocs[0]?.authorityTier || 'TIER_1',
              authoritative: true,
              pageNumber: 1,
              excerpt:
                'Nexora Corporate Brand Palette: Primary Navy (#0A1F36), Dark Teal (#0F766E). Corporate promotional collateral conforms to approved color swatches.',
            },
          ],
        })
      }
    }
  }

  // 1. Price analysis
  const price = /₹\s?(\d{3,4})(?:\s*(?:per|\/)\s*(?:user\s*)?(?:per\s*)?(?:month|mo))?/i.exec(content)
  if (price) {
    const val = price[1]
    const id = `c${seq++}`
    const isAcme = /acme/i.test(content)

    if (!hasApprovedDocs) {
      claims.push({
        id, claimText: price[0], claimType: 'PRICE', verificationStatus: 'UNVERIFIED',
        explanation: 'No approved pricing catalogue found in your organisation Knowledge Base. Claims cannot be verified until authoritative guidelines are uploaded and approved.',
        suggestedCorrection: null, aiConfidence: 0.85, evidence: [],
      })
    } else if (val === '999') {
      claims.push({
        id, claimText: price[0], claimType: 'PRICE', verificationStatus: 'VERIFIED',
        explanation: 'Matches the current authoritative Nexora Pro price in Tier 1 Product Master Catalogue v4.2.',
        suggestedCorrection: null, aiConfidence: 0.98, evidence: evidenceFor(id),
      })
    } else if (val === '799' && campaignCode?.trim().toUpperCase() === 'DIWALI_SPECIAL') {
      claims.push({
        id, claimText: price[0], claimType: 'PRICE', verificationStatus: 'VERIFIED',
        explanation: 'Verified against active campaign exception: DIWALI_SPECIAL authorizes ₹799 per month for Nexora Pro.',
        suggestedCorrection: null, aiConfidence: 0.98, evidence: evidenceFor(id),
      })
    } else if (val === '899' && isAcme) {
      claims.push({
        id, claimText: price[0], claimType: 'PRICE', verificationStatus: 'VERIFIED',
        explanation: 'Verified against Tier 2 Nexora Sales Proposal v2.1: authorized ₹899 exception specifically negotiated for Acme Corp volume contract.',
        suggestedCorrection: null, aiConfidence: 0.96, evidence: [
          { id: `${id}-e1`, documentName: 'Nexora_Sales_Proposal_v2.pdf', authorityTier: 'TIER_2', authoritative: true, pageNumber: 1,
            excerpt: 'Authorized Tier 2 exception specifically negotiated for Acme Corp: approved deal price is ₹899 per user per month billed annually (min 100 seats).' },
          { id: `${id}-e2`, documentName: 'Product_Master_Catalogue_v4.2.pdf', authorityTier: 'TIER_1', authoritative: false, pageNumber: 1,
            excerpt: 'Standard catalogue base price is ₹999 per month. Scoped departmental volume exceptions require Acme agreement reference.' },
        ],
      })
    } else if (val === '899' && !isAcme) {
      claims.push({
        id, claimText: price[0], claimType: 'PRICE', verificationStatus: 'CONFLICT',
        explanation: 'The ₹899 rate is an authorized Tier 2 scoped exception restricted exclusively to Acme Corp contracts. General enterprise pricing requires master rate of ₹999.',
        suggestedCorrection: '₹999 per month (or specify Acme Corp contract qualification)', aiConfidence: 0.94, evidence: evidenceFor(id),
      })
    } else {
      claims.push({
        id, claimText: price[0], claimType: 'PRICE', verificationStatus: 'VIOLATION',
        explanation: `Violation against authoritative Tier 1 Master Catalogue: approved price is ₹999/month, not ₹${val}. Outdated brochure rate of ₹799 is superseded.`,
        suggestedCorrection: '₹999 per user per month', aiConfidence: 0.97, evidence: evidenceFor(id),
      })
    }
  }

  // 2. Unsubstantiated Guarantees & Superlative Claims
  const guarantee = /\b(100%\s*error-free|foolproof|zero\s*risk|zero\s*mistakes|guaranteed\s*perfection|flawless)\b/i.exec(content)
  if (guarantee) {
    const id = `c${seq++}`
    if (!hasApprovedDocs) {
      claims.push({
        id, claimText: guarantee[0], claimType: 'PROMOTION', verificationStatus: 'UNVERIFIED',
        explanation: 'No approved promotional or brand guidelines found. Upload and approve guidelines in Knowledge Base to verify claims.',
        suggestedCorrection: null, aiConfidence: 0.85, evidence: [],
      })
    } else {
      claims.push({
        id, claimText: guarantee[0], claimType: 'PROMOTION', verificationStatus: 'VIOLATION',
        explanation: 'Unsupported promotional guarantee. Section 2 of Approved Claims Register strictly prohibits unsubstantiated absolute guarantees such as "100% error-free" or "foolproof compliance".',
        suggestedCorrection: 'verified brand governance with deterministic multi-tier checking', aiConfidence: 0.95, evidence: [
          { id: `${id}-e1`, documentName: 'Approved_Claims_Register.pdf', authorityTier: 'TIER_1', authoritative: true, pageNumber: 2,
            excerpt: 'Prohibited Claims: Claims promising absolute, unsubstantiated guarantees (e.g., "100% error-free guarantee", "foolproof compliance", "zero risk") are strictly prohibited under brand governance.' },
        ],
      })
    }
  } else {
    const fast = /\b(fastest|best|#1|number one|unbeatable|infinitely superior)\b/i.exec(content)
    if (fast) {
      const id = `c${seq++}`
      claims.push({
        id, claimText: fast[0], claimType: 'PROMOTION', verificationStatus: 'UNVERIFIED',
        explanation: hasApprovedDocs
          ? 'Unsupported superiority claim. Approved Claims Register requires third-party certified benchmark evidence for comparative claims.'
          : 'Missing knowledge source. Upload benchmark documentation to verify comparative superiority claims.',
        suggestedCorrection: 'enterprise-grade brand governance platform', aiConfidence: 0.88, evidence: hasApprovedDocs ? [
          { id: `${id}-e1`, documentName: 'Approved_Claims_Register.pdf', authorityTier: 'TIER_1', authoritative: true, pageNumber: 2,
            excerpt: 'Unsupported superiority claims (e.g. "the only real AI brand solution" or "infinitely superior") are prohibited without certified independent third-party market validation.' },
        ] : [],
      })
    }
  }

  // 3. Tone & Prohibited Language
  const tone = /\b(scam|junk|foolish|regret it|idiotic|stupid)\b/i.exec(content)
  if (tone) {
    const id = `c${seq++}`
    if (!hasApprovedDocs) {
      claims.push({
        id, claimText: tone[0], claimType: 'TONE', verificationStatus: 'UNVERIFIED',
        explanation: 'Potentially aggressive phrasing detected. Upload and approve brand tone guidelines to enforce standard vocabulary.',
        suggestedCorrection: 'respectful professional phrasing', aiConfidence: 0.85, evidence: [],
      })
    } else {
      claims.push({
        id, claimText: tone[0], claimType: 'TONE', verificationStatus: 'VIOLATION',
        explanation: 'Tone and conduct violation. Section 2 of Brand Guidelines strictly prohibits insults, aggressive expressions, and disrespectful communication toward competitors or customers.',
        suggestedCorrection: 'respectful, objective professional phrasing', aiConfidence: 0.96, evidence: [
          { id: `${id}-e1`, documentName: 'Brand_Guidelines_v3.pdf', authorityTier: 'TIER_1', authoritative: true, pageNumber: 2,
            excerpt: 'Insults, offensive expressions, aggressive language, and disrespectful communication are strictly prohibited. Maintain respectful, confident, and customer-focused tone.' },
        ],
      })
    }
  }

  // 4. Terminology & Unapproved Product Names (Nexora specific only when in Nexora org)
  if (currentOrgId === DEFAULT_NEXORA_ORG_ID) {
    const term = /\b(Nexora Standard|Nexora Lite|Nexora Basic|Nexora App|The Nexora Tool|AI Judge|Grammar Cop)\b/i.exec(content)
    if (term) {
      const id = `c${seq++}`
      claims.push({
        id, claimText: term[0], claimType: 'TERMINOLOGY', verificationStatus: 'VIOLATION',
        explanation: `Terminology violation. Terminology & Messaging Guide designates "${term[0]}" as unapproved or deprecated. The official product name is strictly "Nexora Pro" or "Nexora Pro Elite".`,
        suggestedCorrection: 'Nexora Pro', aiConfidence: 0.98, evidence: [
          { id: `${id}-e1`, documentName: 'Terminology_and_Messaging_Guide.pdf', authorityTier: 'TIER_1', authoritative: true, pageNumber: 1,
            excerpt: 'Official Product Names: The primary brand governance offering must always be named "Nexora Pro" or "Nexora Pro Elite". Strictly prohibited names include "Nexora Standard", "Nexora Lite", "Nexora Basic".' },
        ],
      })
    }
  }

  // If no claims found yet in a workspace without approved documents, detect any factual statements
  if (claims.length === 0 && !hasApprovedDocs && content.trim().length > 15) {
    const id = `c${seq++}`
    const snippet = content.trim().split(/[.\n]/)[0].substring(0, 80)
    claims.push({
      id,
      claimText: snippet,
      claimType: 'FACTUAL',
      verificationStatus: 'UNVERIFIED',
      explanation: 'No approved knowledge documents exist in this workspace. Upload and approve knowledge sources (such as Brand Guidelines or Catalogues) in Knowledge Base to verify claims.',
      suggestedCorrection: null,
      aiConfidence: 0.75,
      evidence: [],
    })
  }

  const bad = claims.some((c) => c.verificationStatus !== 'VERIFIED')
  return { claims, status: bad ? 'FLAGGED' : 'VERIFIED' }
}

function me(): User {
  const stored = currentUserId ?? (() => { try { return localStorage.getItem('claimledger.token')?.replace('mock-', '') ?? null } catch { return null } })()
  const u = USERS.find((x) => x.id === stored)
  if (!u) throw new ApiError('Please sign in again.', 401)
  currentUserId = u.id
  currentOrgId = u.organisationId || DEFAULT_NEXORA_ORG_ID
  return strip(u)
}

async function create(
  title: string,
  content: string,
  type: ContentType,
  departmentId?: string,
  fileUrl?: string | null,
  file?: File,
  campaignCode?: string
): Promise<Submission> {
  const user = me()
  await wait(2100) // allow user to follow the 4-stage scanning stepper naturally
  const id = `sub-${seq++}`
  const depts = mockOrgDepartments.get(currentOrgId) ?? DEPARTMENTS
  const defaultDept = depts[0]?.id ?? SALES.id
  const dep = departmentId ?? user.departmentId ?? defaultDept
  const { claims, status } = analyse(content, type, file, title, campaignCode)
  const s: Submission = {
    id,
    title,
    content,
    contentType: type,
    filePath: file ? `uploads/documents/submissions/${id}_${file.name}` : null,
    fileUrl: fileUrl ?? (type === 'IMAGE' ? fileUrl : null),
    departmentId: dep,
    departmentName: deptName(dep),
    submittedBy: user.id,
    submittedByName: user.fullName,
    status,
    revisionNumber: 1,
    createdAt: new Date().toISOString(),
    claims,
    campaignCode: campaignCode ? campaignCode.trim().toUpperCase() : undefined,
    organisationId: currentOrgId,
    visualColorDetails: type === 'IMAGE' ? [
      {
        hex: /pink|neon|ff1493/i.test(`${file?.name || ''} ${title} ${content}`) ? '#FF1493' : '#0F766E',
        deltaE: /pink|neon|ff1493/i.test(`${file?.name || ''} ${title} ${content}`) ? 58.4 : 0.0,
        nearestApprovedHex: '#0F766E',
        nearestApprovedName: 'Nexora Teal',
        isApproved: !/pink|neon|ff1493/i.test(`${file?.name || ''} ${title} ${content}`),
      },
      {
        hex: '#0A1F36',
        deltaE: 0.0,
        nearestApprovedHex: '#0A1F36',
        nearestApprovedName: 'Nexora Navy',
        isApproved: true,
      },
      {
        hex: '#F8FAFC',
        deltaE: 0.0,
        nearestApprovedHex: '#F8FAFC',
        nearestApprovedName: 'Canvas Slate',
        isApproved: true,
      },
    ] : undefined,
  }
  subs.set(id, s)
  log(id, user, 'SUBMITTED', 'Initial submission created')
  log(id, { ...user, fullName: 'System', email: '', role: 'ADMIN' }, 'ANALYZED', `${claims.length} claim(s) checked`)
  saveMockState()
  return structuredClone(s)
}

const docAudits = new Map<string, AuditEntry[]>()

// Pre-seed document audit logs
docAudits.set('dc000008-0000-0000-0000-000000000008', [
  { id: 'da-bg3', submissionId: undefined, actorName: 'Arjun Sharma', actorEmail: 'admin@nexora.com', actorRole: 'ADMIN', action: 'KNOWLEDGE_UPLOADED', comment: 'Uploaded Brand Guidelines v3.0 covering personality, tone, prohibited language, and accessibility for governance review.', createdAt: '2026-11-09T10:00:00Z' },
])

docAudits.set('dc000009-0000-0000-0000-000000000009', [
  { id: 'da-acr1', submissionId: undefined, actorName: 'Arjun Sharma', actorEmail: 'admin@nexora.com', actorRole: 'ADMIN', action: 'KNOWLEDGE_UPLOADED', comment: 'Uploaded Approved Claims Register v1.0 with certified evidence, required qualifications, and prohibited claims.', createdAt: '2026-11-09T10:30:00Z' },
])

docAudits.set('dc000010-0000-0000-0000-000000000010', [
  { id: 'da-tmg1', submissionId: undefined, actorName: 'Arjun Sharma', actorEmail: 'admin@nexora.com', actorRole: 'ADMIN', action: 'KNOWLEDGE_UPLOADED', comment: 'Uploaded Terminology and Messaging Guide v1.0 with approved product nomenclature, company boilerplate, and positioning.', createdAt: '2026-11-09T11:00:00Z' },
])

docAudits.set('dc000002-0000-0000-0000-000000000002', [
  { id: 'da-sp1', submissionId: undefined, actorName: 'Rahul Verma', actorEmail: 'manager@nexora.com', actorRole: 'Sales Manager', action: 'KNOWLEDGE_UPLOADED', comment: 'Uploaded Nexora Sales Proposal v2.1 with authorized Acme Corp ₹899 exception.', createdAt: '2026-01-15T12:00:00Z' },
  { id: 'da-sp2', submissionId: undefined, actorName: 'Arjun Sharma', actorEmail: 'admin@nexora.com', actorRole: 'ADMIN', action: 'KNOWLEDGE_APPROVED', comment: 'Approved departmental Tier 2 exception scoped strictly to Acme Corp contract.', createdAt: '2026-01-16T09:00:00Z' },
])

docAudits.set('dc000005-0000-0000-0000-000000000005', [
  { id: 'da1', submissionId: undefined, actorName: 'Priya Menon', actorEmail: 'creator@nexora.com', actorRole: 'HR Specialist', action: 'KNOWLEDGE_UPLOADED', comment: 'Uploaded regional compensation addendum v1.2 for departmental review.', createdAt: '2026-11-07T11:00:00Z' },
])

docAudits.set('dc000006-0000-0000-0000-000000000006', [
  { id: 'da2', submissionId: undefined, actorName: 'Kiran Mehta', actorEmail: 'creator@nexora.com', actorRole: 'Marketing Copywriter', action: 'KNOWLEDGE_UPLOADED', comment: 'Uploaded Q4 social media copywriting guide for APAC campaigns.', createdAt: '2026-11-08T09:30:00Z' },
])

docAudits.set('dc000007-0000-0000-0000-000000000007', [
  { id: 'da3', submissionId: undefined, actorName: 'Rahul Verma', actorEmail: 'manager@nexora.com', actorRole: 'Sales Manager', action: 'KNOWLEDGE_UPLOADED', comment: 'Uploaded partner discount scheme copy.', createdAt: '2026-11-04T14:00:00Z' },
  { id: 'da4', submissionId: undefined, actorName: 'Arjun Sharma', actorEmail: 'admin@nexora.com', actorRole: 'ADMIN', action: 'KNOWLEDGE_WITHDRAWN', comment: 'Rejected by Admin: Contains outdated promotional discount rate conflicting with Tier 1 Master Catalogue pricing.', createdAt: '2026-11-06T16:20:00Z' },
])

const userAudits: AuditEntry[] = [
  {
    id: 'ua1',
    actorName: 'Asha Rao',
    actorEmail: 'admin@nexora.com',
    actorRole: 'ADMIN',
    action: 'USER_CREATED',
    resourceName: 'Priya Menon (creator@nexora.com)',
    departmentName: 'HR',
    comment: 'Invited new user Priya Menon with Content Creator role in HR department.',
    createdAt: '2026-11-06T09:15:00Z',
  },
  {
    id: 'ua2',
    actorName: 'Asha Rao',
    actorEmail: 'admin@nexora.com',
    actorRole: 'ADMIN',
    action: 'USER_UPDATED',
    resourceName: 'Dev Sharma (reviewer@nexora.com)',
    departmentName: 'Marketing',
    comment: 'Granted Knowledge Approver authority permission.',
    createdAt: '2026-11-07T10:00:00Z',
  },
  {
    id: 'ua3',
    actorName: 'Asha Rao',
    actorEmail: 'admin@nexora.com',
    actorRole: 'ADMIN',
    action: 'USER_STATUS_TOGGLED',
    resourceName: 'Rahul Verma (manager@nexora.com)',
    departmentName: 'Sales',
    comment: 'User account status set to ACTIVE.',
    createdAt: '2026-11-07T14:30:00Z',
  },
]

let MOCK_DOCS: KnowledgeDoc[] = [
  // 1. Brand Guidelines v3.0 (Tier 1, DRAFT)
  {
    id: 'dc000008-0000-0000-0000-000000000008',
    name: 'Brand_Guidelines_v3.pdf',
    category: 'BRAND',
    approvalStatus: 'DRAFT',
    authorityTier: 'TIER_1',
    version: '3.0',
    productScope: 'ALL',
    region: 'GLOBAL',
    channel: 'ALL',
    departmentId: MKT.id,
    departmentName: 'Marketing',
    effectiveDate: '2026-11-01',
    expiryDate: '2027-10-31',
    uploadedBy: 'Arjun Sharma',
    chunkCount: 3,
    createdAt: '2026-11-09T10:00:00Z',
  },
  // 2. Approved Claims Register (Tier 1, DRAFT)
  {
    id: 'dc000009-0000-0000-0000-000000000009',
    name: 'Approved_Claims_Register.pdf',
    category: 'BRAND',
    approvalStatus: 'DRAFT',
    authorityTier: 'TIER_1',
    version: '1.0',
    productScope: 'Nexora Pro',
    region: 'GLOBAL',
    channel: 'ALL',
    departmentId: MKT.id,
    departmentName: 'Marketing',
    effectiveDate: '2026-11-01',
    expiryDate: '2027-10-31',
    uploadedBy: 'Arjun Sharma',
    chunkCount: 2,
    createdAt: '2026-11-09T10:30:00Z',
  },
  // 3. Terminology & Messaging Guide (Tier 1, DRAFT)
  {
    id: 'dc000010-0000-0000-0000-000000000010',
    name: 'Terminology_and_Messaging_Guide.pdf',
    category: 'TERMINOLOGY',
    approvalStatus: 'DRAFT',
    authorityTier: 'TIER_1',
    version: '1.0',
    productScope: 'ALL',
    region: 'GLOBAL',
    channel: 'ALL',
    departmentId: MKT.id,
    departmentName: 'Marketing',
    effectiveDate: '2026-11-01',
    expiryDate: '2027-10-31',
    uploadedBy: 'Arjun Sharma',
    chunkCount: 2,
    createdAt: '2026-11-09T11:00:00Z',
  },
  // 4. Product Master Catalogue (Tier 1, APPROVED)
  {
    id: 'dc000003-0000-0000-0000-000000000003',
    name: 'Product_Master_Catalogue_v4.2.pdf',
    category: 'PRODUCTS',
    approvalStatus: 'APPROVED',
    authorityTier: 'TIER_1',
    version: '4.2',
    productScope: 'Nexora Pro',
    region: 'GLOBAL',
    channel: 'ALL',
    departmentId: SALES.id,
    departmentName: 'Sales',
    effectiveDate: '2026-11-01',
    expiryDate: '2027-10-31',
    uploadedBy: 'Arjun Sharma',
    chunkCount: 2,
    createdAt: '2026-11-01T08:00:00Z',
  },
  // 5. Brand Guidelines v2.0 (Tier 1, APPROVED)
  {
    id: 'dc000004-0000-0000-0000-000000000004',
    name: 'Brand_Guidelines_v2.pdf',
    category: 'BRAND',
    approvalStatus: 'APPROVED',
    authorityTier: 'TIER_1',
    version: '2.0',
    productScope: 'ALL',
    region: 'GLOBAL',
    channel: 'ALL',
    departmentId: MKT.id,
    departmentName: 'Marketing',
    effectiveDate: '2026-06-01',
    expiryDate: '2027-06-30',
    uploadedBy: 'Arjun Sharma',
    chunkCount: 2,
    createdAt: '2026-06-01T10:00:00Z',
  },
  // 6. Nexora Sales Proposal v2.1 (Tier 2, APPROVED - Acme Corp Exception)
  {
    id: 'dc000002-0000-0000-0000-000000000002',
    name: 'Nexora_Sales_Proposal_v2.pdf',
    category: 'DEPARTMENTAL',
    approvalStatus: 'APPROVED',
    authorityTier: 'TIER_2',
    version: '2.1',
    productScope: 'Nexora Pro',
    region: 'GLOBAL',
    channel: 'ALL',
    departmentId: SALES.id,
    departmentName: 'Sales',
    effectiveDate: '2026-01-01',
    expiryDate: '2026-12-31',
    uploadedBy: 'Rahul Verma',
    chunkCount: 2,
    createdAt: '2026-01-15T12:00:00Z',
  },
  // 7. Nexora Regional Compensation Addendum (Tier 2, DRAFT)
  {
    id: 'dc000005-0000-0000-0000-000000000005',
    name: 'Nexora_Regional_Compensation_Addendum_2026.pdf',
    category: 'DEPARTMENTAL',
    approvalStatus: 'DRAFT',
    authorityTier: 'TIER_2',
    version: '1.2',
    productScope: 'All Products',
    region: 'GLOBAL',
    channel: 'INTERNAL',
    departmentId: DEPARTMENTS[2].id,
    departmentName: 'HR & Compensation',
    effectiveDate: '2026-11-01',
    expiryDate: '2027-10-31',
    uploadedBy: 'Priya Menon',
    chunkCount: 2,
    createdAt: '2026-11-07T11:00:00Z',
  },
  // 8. Nexora Old Brochure (Tier 3, SUPERSEDED)
  {
    id: 'dc000001-0000-0000-0000-000000000001',
    name: 'Nexora_Old_Brochure_v1.pdf',
    category: 'ASSETS',
    approvalStatus: 'SUPERSEDED',
    authorityTier: 'TIER_3',
    version: '1.0',
    productScope: 'Nexora Pro',
    region: 'GLOBAL',
    channel: 'ALL',
    departmentId: MKT.id,
    departmentName: 'Marketing',
    effectiveDate: '2025-01-01',
    expiryDate: '2026-06-30',
    uploadedBy: 'Kiran Mehta',
    chunkCount: 1,
    createdAt: '2025-01-01T09:00:00Z',
  },
  // 9. APAC Promotional Discount Scheme (Tier 3, REJECTED)
  {
    id: 'dc000007-0000-0000-0000-000000000007',
    name: 'Nexora_APAC_Promotional_Discount_Scheme_Outdated.pdf',
    category: 'ASSETS',
    approvalStatus: 'REJECTED',
    authorityTier: 'TIER_3',
    version: '0.9',
    productScope: 'Nexora Pro',
    region: 'APAC',
    channel: 'PARTNER',
    departmentId: SALES.id,
    departmentName: 'Sales',
    effectiveDate: '2025-06-01',
    expiryDate: '2025-12-31',
    uploadedBy: 'Rahul Verma',
    chunkCount: 1,
    createdAt: '2026-11-04T14:00:00Z',
  },
  // 10. Q4 Social Media Copywriting Kit (Tier 3, DRAFT)
  {
    id: 'dc000006-0000-0000-0000-000000000006',
    name: 'Nexora_Q4_Social_Media_Copywriting_Kit.pdf',
    category: 'BRAND',
    approvalStatus: 'DRAFT',
    authorityTier: 'TIER_3',
    version: '1.0',
    productScope: 'Nexora Pro',
    region: 'APAC',
    channel: 'SOCIAL',
    departmentId: MKT.id,
    departmentName: 'Marketing',
    effectiveDate: '2026-11-01',
    expiryDate: '2027-03-31',
    uploadedBy: 'Kiran Mehta',
    chunkCount: 1,
    createdAt: '2026-11-08T09:30:00Z',
  },
  // 11. Nexora Official Visual Brand Assets (Tier 1, APPROVED)
  {
    id: 'dc000011-0000-0000-0000-000000000011',
    name: 'Nexora_Official_Visual_Brand_Assets_v2.0.pdf',
    category: 'ASSETS',
    approvalStatus: 'APPROVED',
    authorityTier: 'TIER_1',
    version: '2.0',
    productScope: 'All Products',
    region: 'GLOBAL',
    channel: 'ALL',
    departmentId: MKT.id,
    departmentName: 'Marketing',
    effectiveDate: '2026-01-01',
    expiryDate: '2028-12-31',
    uploadedBy: 'Asha Rao',
    chunkCount: 3,
    createdAt: '2026-11-09T08:00:00Z',
  },
  // 12. Nexora Primary Logo & Emblem (Tier 1, APPROVED)
  {
    id: 'dc000012-0000-0000-0000-000000000012',
    name: 'Nexora_Secondary_Emblem_Mark.png',
    category: 'ASSETS',
    approvalStatus: 'APPROVED',
    authorityTier: 'TIER_1',
    version: '1.0',
    productScope: 'All Products',
    region: 'GLOBAL',
    channel: 'ALL',
    departmentId: MKT.id,
    departmentName: 'Marketing',
    effectiveDate: '2026-01-01',
    expiryDate: '2028-12-31',
    uploadedBy: 'Asha Rao',
    chunkCount: 1,
    createdAt: '2026-11-09T08:30:00Z',
  },
]

const DEMO_STATE_KEY = 'claimledger.demo_state.v1'

interface DemoSnapshot {
  seq: number
  currentOrgId: string
  orgProfile: OrganisationProfile
  users: (User & { password: string })[]
  departments: DepartmentItem[]
  organisations: [string, OrganisationProfile][]
  orgDepartments: [string, DepartmentItem[]][]
  orgAudits: [string, AuditEntry[]][]
  authorityRules: AuthorityEngineConfig
  campaigns: Campaign[]
  subs: [string, Submission][]
  audits: [string, AuditEntry[]][]
  docAudits: [string, AuditEntry[]][]
  userAudits: AuditEntry[]
  docs: KnowledgeDoc[]
}

function captureSnapshot(): DemoSnapshot {
  return structuredClone({
    seq,
    currentOrgId,
    orgProfile,
    users: USERS,
    departments: mockDepartments,
    organisations: [...mockOrganisations.entries()],
    orgDepartments: [...mockOrgDepartments.entries()],
    orgAudits: [...mockOrgAudits.entries()],
    authorityRules: mockAuthorityRules,
    campaigns: mockCampaigns,
    subs: [...subs.entries()],
    audits: [...audits.entries()],
    docAudits: [...docAudits.entries()],
    userAudits,
    docs: MOCK_DOCS,
  })
}

const INITIAL_DEMO_SNAPSHOT: DemoSnapshot = captureSnapshot()

function applySnapshot(snap: Partial<DemoSnapshot>) {
  if (typeof snap.seq === 'number') seq = snap.seq
  if (typeof snap.currentOrgId === 'string') currentOrgId = snap.currentOrgId
  if (snap.orgProfile) orgProfile = structuredClone(snap.orgProfile)
  if (Array.isArray(snap.users)) USERS.splice(0, USERS.length, ...structuredClone(snap.users))
  if (Array.isArray(snap.departments)) mockDepartments = structuredClone(snap.departments)
  if (Array.isArray(snap.organisations)) {
    mockOrganisations.clear()
    snap.organisations.forEach(([k, v]) => mockOrganisations.set(k, structuredClone(v)))
  }
  if (Array.isArray(snap.orgDepartments)) {
    mockOrgDepartments.clear()
    snap.orgDepartments.forEach(([k, v]) => mockOrgDepartments.set(k, structuredClone(v)))
  }
  if (Array.isArray(snap.orgAudits)) {
    mockOrgAudits.clear()
    snap.orgAudits.forEach(([k, v]) => mockOrgAudits.set(k, structuredClone(v)))
  }
  if (snap.authorityRules) mockAuthorityRules = structuredClone(snap.authorityRules)
  if (Array.isArray(snap.campaigns)) mockCampaigns = structuredClone(snap.campaigns)
  if (Array.isArray(snap.subs)) {
    subs.clear()
    snap.subs.forEach(([k, v]) => subs.set(k, structuredClone(v)))
  }
  if (Array.isArray(snap.audits)) {
    audits.clear()
    snap.audits.forEach(([k, v]) => audits.set(k, structuredClone(v)))
  }
  if (Array.isArray(snap.docAudits)) {
    docAudits.clear()
    snap.docAudits.forEach(([k, v]) => docAudits.set(k, structuredClone(v)))
  }
  if (Array.isArray(snap.userAudits)) {
    userAudits.splice(0, userAudits.length, ...structuredClone(snap.userAudits))
  }
  if (Array.isArray(snap.docs)) {
    MOCK_DOCS = structuredClone(snap.docs)
  }
}

function saveMockState() {
  try {
    if (typeof window === 'undefined') return
    localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(captureSnapshot()))
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function hydrateMockState() {
  try {
    if (typeof window === 'undefined') return
    const raw = localStorage.getItem(DEMO_STATE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as Partial<DemoSnapshot>
    if (parsed && Array.isArray(parsed.subs)) {
      applySnapshot(parsed)
    }
  } catch {
    // Ignore corrupt local state and fall back to seed data
  }
}

export function resetMockDemoState() {
  try {
    if (typeof window !== 'undefined') localStorage.removeItem(DEMO_STATE_KEY)
  } catch {
    // ignore
  }
  applySnapshot(INITIAL_DEMO_SNAPSHOT)
}

hydrateMockState()

export const mockApi: Api = {
  async login(email, password): Promise<LoginResponse> {
    const cleanEmail = email.trim().toLowerCase()
    const resolvedEmail = cleanEmail.endsWith('@claimledger.dev')
      ? cleanEmail.replace('@claimledger.dev', '@nexora.com')
      : cleanEmail

    const u = USERS.find((x) => x.email === resolvedEmail)
    if (u && (u.password === password || password === 'Demo@1234')) {
      currentUserId = u.id
      currentOrgId = u.organisationId || DEFAULT_NEXORA_ORG_ID
      return { token: `mock-${u.id}`, tokenType: 'Bearer', user: strip(u) }
    }
    throw new ApiError('Invalid email or password.', 401)
  },
  async register(req: RegisterRequest): Promise<LoginResponse> {
    await wait(60)
    const cleanEmail = req.email.trim().toLowerCase()
    if (USERS.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new ApiError('Email address is already registered. Please sign in or use another email.', 400)
    }
    const orgId = `org-${Date.now()}`
    const orgSlug = req.companyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'workspace'

    const newOrg: OrganisationProfile = {
      id: orgId,
      name: req.companyName.trim(),
      slug: orgSlug,
      description: `Workspace for ${req.companyName.trim()}`,
      website: `https://${orgSlug}.com`,
      contactEmail: cleanEmail,
      createdAt: new Date().toISOString(),
    }
    mockOrganisations.set(orgId, newOrg)

    const defaultDepts: DepartmentItem[] = [
      { id: `dept-${orgId}-mkt`, name: 'Marketing', code: 'MKT', description: 'Brand campaigns, product marketing, and public communications.', isActive: true, userCount: 0, documentCount: 0 },
      { id: `dept-${orgId}-sales`, name: 'Sales', code: 'SALES', description: 'Client proposals, pitch decks, and commercial agreements.', isActive: true, userCount: 0, documentCount: 0 },
      { id: `dept-${orgId}-hr`, name: 'Human Resources', code: 'HR', description: 'Talent recruitment, internal policies, and culture guidelines.', isActive: true, userCount: 0, documentCount: 0 },
    ]
    mockOrgDepartments.set(orgId, defaultDepts)

    const newAdmin: User & { password: string } = {
      id: `u-${Date.now()}`,
      fullName: req.fullName.trim(),
      email: cleanEmail,
      role: 'ADMIN',
      departmentId: null,
      departmentName: null,
      isActive: true,
      canApproveKnowledge: true,
      organisationId: orgId,
      createdAt: new Date().toISOString(),
      password: req.password,
    }
    USERS.push(newAdmin)

    const orgAuditList: AuditEntry[] = [
      {
        id: `aud-${Date.now()}-1`,
        actorName: newAdmin.fullName,
        actorEmail: newAdmin.email,
        actorRole: 'ADMIN',
        action: 'USER_CREATED',
        resourceName: `${newAdmin.fullName} (${newAdmin.email})`,
        departmentName: 'Organisation-wide',
        comment: 'Initial Organisation Admin account created during workspace registration.',
        createdAt: new Date().toISOString(),
      },
    ]
    mockOrgAudits.set(orgId, orgAuditList)

    currentUserId = newAdmin.id
    currentOrgId = orgId
    saveMockState()

    return {
      token: `mock-${newAdmin.id}`,
      tokenType: 'Bearer',
      user: strip(newAdmin),
    }
  },
  async me() { return me() },
  createTextSubmission: ({ title, content, departmentId, campaignCode }) =>
    create(title, content, 'TEXT', departmentId, null, undefined, campaignCode),
  createPdfSubmission: ({ title, file, departmentId, campaignCode }) =>
    create(title, 'Great news! Nexora Pro is now available at ₹799 per month. It is the fastest platform around.', 'PDF', departmentId, null, file, campaignCode),
  createImageSubmission: async ({ title, file, departmentId, text, creatorNotes, campaignCode }) => {
    const fileUrl = file ? URL.createObjectURL(file) : null
    const textContent =
      text && text.trim()
        ? text
        : file?.name.toLowerCase().includes('799')
          ? 'Nexora Pro is available for ₹799 per month! Complete enterprise AI brand compliance.'
          : file?.name.toLowerCase().includes('999')
            ? 'Nexora Pro is officially available at ₹999 per user per month billed annually.'
            : ''
    const sub = await create(title, textContent, 'IMAGE', departmentId, fileUrl, file, campaignCode)
    sub.creatorNotes = creatorNotes ?? (text && text.trim() ? text : null)
    const saved = subs.get(sub.id)
    if (saved) saved.creatorNotes = sub.creatorNotes
    saveMockState()
    return sub
  },
  async getSubmission(id) {
    const user = me()
    const s = subs.get(id)
    if (!s || (s.organisationId && s.organisationId !== currentOrgId)) {
      throw new ApiError('Submission not found', 404)
    }
    if (user.role === 'CREATOR' && s.submittedBy !== user.id) {
      throw new ApiError('Creators are only permitted to access their own submissions.', 403)
    }
    return structuredClone(s)
  },
  async listSubmissions() {
    const user = me()
    const all = [...subs.values()]
      .filter((s) => (s.organisationId ?? DEFAULT_NEXORA_ORG_ID) === currentOrgId)
      .reverse()
    let visible = all
    if (user.role === 'CREATOR') {
      visible = all.filter((s) => s.submittedBy === user.id)
    } else if (user.role !== 'ADMIN' && user.role !== 'REVIEWER') {
      visible = all.filter((s) => s.departmentId === user.departmentId)
    }
    return structuredClone(visible)
  },
  async reviewSubmission(id, action, comment) {
    await wait(250)
    const user = me()
    if (user.role === 'CREATOR' || user.role === 'DEPT_MANAGER') throw new ApiError('You do not have permission to do that.', 403)
    const s = subs.get(id)
    if (!s) throw new ApiError('Submission not found', 404)
    s.status = action === 'REVIEWER_APPROVED' ? 'APPROVED' : action === 'REVIEWER_REJECTED' ? 'REJECTED' : 'CHANGES_REQUESTED'
    s.updatedAt = new Date().toISOString()
    log(id, user, action, comment)
    saveMockState()
    return structuredClone(s)
  },
  async reviseSubmission(id, content, comment, file, creatorNotes) {
    await wait(2100)
    const user = me()
    const s = subs.get(id)
    if (!s) throw new ApiError('Submission not found', 404)
    if (user.role === 'CREATOR' && s.submittedBy !== user.id) {
      throw new ApiError('Creators are only permitted to revise their own submissions.', 403)
    }

    if (creatorNotes) {
      s.creatorNotes = creatorNotes
    }

    // If replacement file was provided, update fileUrl and filePath
    if (file) {
      s.filePath = `uploads/documents/submissions/${s.id}_${file.name}`
      try {
        s.fileUrl = URL.createObjectURL(file)
      } catch {
        // ignore
      }
    }

    // Determine the active file to analyze
    const activeFileName = file
      ? file.name
      : s.filePath
        ? s.filePath.split('/').pop() || ''
        : ''

    const fileForAnalysis: File | undefined = file || (activeFileName ? ({ name: activeFileName } as File) : undefined)

    let { claims, status } = analyse(content, s.contentType, fileForAnalysis, s.title, s.campaignCode ?? undefined)

    // IMPORTANT VISUAL GOVERNANCE RULE:
    // If this is an IMAGE submission and the original visual asset had visual brand violations:
    // Visual brand violations (unapproved logo / unapproved colors) CANNOT be resolved by editing text copy alone!
    // If the creator did not provide a replacement image file, ClaimLedger MUST NOT agree and MUST maintain the violations.
    if (s.contentType === 'IMAGE') {
      const previouslyHadVisualViolations = s.claims.some(
        (c) => c.claimType === 'VISUAL_BRAND' && c.verificationStatus !== 'VERIFIED'
      )

      if (previouslyHadVisualViolations && !file) {
        // Visual asset was NOT replaced: maintain violations and explicitly explain why ClaimLedger rejected clearance
        const approvedVisualDocs = MOCK_DOCS.filter(
          (d) =>
            (d.organisationId ?? DEFAULT_NEXORA_ORG_ID) === currentOrgId &&
            d.category === 'ASSETS' &&
            d.approvalStatus === 'APPROVED'
        )

        claims = claims.filter((c) => c.claimType !== 'VISUAL_BRAND')

        claims.push({
          id: `c${seq++}`,
          claimText: 'Official Brand Identity: Visual Asset Not Replaced (Unapproved Branding)',
          claimType: 'VISUAL_BRAND',
          verificationStatus: 'VIOLATION',
          explanation:
            'Revision rejected by visual governance: Visual asset was not replaced. Editing text copy does not resolve visual brand violations. You must replace the image file with an official approved company mark.',
          suggestedCorrection: 'Upload or select an official approved corporate logo asset before resubmitting.',
          aiConfidence: 0.99,
          evidence: [
            {
              id: `c${seq++}-e1`,
              documentName: approvedVisualDocs[0]?.name || 'Nexora_Official_Visual_Brand_Assets_v2.0.pdf',
              authorityTier: approvedVisualDocs[0]?.authorityTier || 'TIER_1',
              authoritative: true,
              pageNumber: 1,
              excerpt:
                'Brand Guidelines - Section 1.2: Official Logo Placement: Every public promotional banner, social graphic, and digital ad must include the approved company logo mark with minimum clear space. Unapproved third-party or competitor logos are strictly prohibited.',
            },
          ],
        })

        claims.push({
          id: `c${seq++}`,
          claimText: 'Brand Colour Palette Compliance: Unapproved Palette Retained',
          claimType: 'VISUAL_BRAND',
          verificationStatus: 'VIOLATION',
          explanation:
            'Visual brand palette compliance remains unresolved because the underlying graphic asset was not replaced with an approved corporate visual asset.',
          suggestedCorrection:
            'Re-export marketing graphics using official corporate primary navy (#0A1F36) and dark teal (#0F766E).',
          aiConfidence: 0.97,
          evidence: [
            {
              id: `c${seq++}-e2`,
              documentName: approvedVisualDocs[0]?.name || 'Nexora_Official_Visual_Brand_Assets_v2.0.pdf',
              authorityTier: approvedVisualDocs[0]?.authorityTier || 'TIER_1',
              authoritative: true,
              pageNumber: 1,
              excerpt:
                'Nexora Corporate Brand Palette: Primary Navy (#0A1F36), Dark Teal (#0F766E), Light Teal Accent (#5EEAD4). Unapproved neon and off-palette hues are strictly disallowed in customer-facing collateral.',
            },
          ],
        })

        status = 'FLAGGED'
      } else {
        const hasBad = claims.some((c) => c.verificationStatus !== 'VERIFIED')
        status = hasBad ? 'FLAGGED' : 'VERIFIED'
      }
    }

    Object.assign(s, {
      content,
      claims,
      status,
      revisionNumber: s.revisionNumber + 1,
      updatedAt: new Date().toISOString(),
    })
    log(id, user, 'CREATOR_REVISED', comment || 'Content revised')
    log(id, { ...user, fullName: 'System', email: '', role: 'ADMIN' }, 'ANALYZED', `${claims.length} claim(s) checked`)
    saveMockState()
    return structuredClone(s)
  },
  async getSubmissionRevisions(id) {
    const s = subs.get(id)
    if (!s) return []
    return [
      {
        id: `rev-${id}-1`,
        submissionId: id,
        revisionNumber: s.revisionNumber,
        content: s.content,
        creatorNotes: s.creatorNotes,
        filePath: s.filePath,
        contentType: s.contentType || 'TEXT',
        totalClaims: s.claims.length,
        verifiedClaims: s.claims.filter((c) => c.verificationStatus === 'VERIFIED').length,
        violationClaims: s.claims.filter((c) => c.verificationStatus === 'VIOLATION').length,
        unverifiedClaims: s.claims.filter((c) => c.verificationStatus === 'UNVERIFIED').length,
        conflictClaims: s.claims.filter((c) => c.verificationStatus === 'CONFLICT').length,
        revisionComment: 'Current active revision snapshot',
        createdAt: s.createdAt,
      },
    ]
  },
  async getSubmissionDiff(id: string, fromRev: number, toRev: number) {
    const s = subs.get(id)
    const fromContent = "Nexora Pro costs ₹999 per user per month."
    const toContent = s?.content || "Subscribe to Nexora Pro for just ₹799 monthly."
    const fromNotes = "Initial creator draft copy"
    const toNotes = s?.creatorNotes || "Updated pricing per promotional brief"

    const isPriceDrop = /799/.test(toContent)

    return {
      submissionId: id,
      fromRevision: fromRev,
      toRevision: toRev,
      fromContent,
      toContent,
      fromCreatorNotes: fromNotes,
      toCreatorNotes: toNotes,
      textDiff: [
        { type: 'REMOVED', text: 'Nexora Pro costs ' },
        { type: 'ADDED', text: 'Subscribe to ' },
        { type: 'UNCHANGED', text: 'Nexora Pro ' },
        { type: 'ADDED', text: 'for just ' },
        { type: 'REMOVED', text: '₹999 per user per month.' },
        { type: 'ADDED', text: '₹799 monthly.' },
      ],
      claimDiffs: [
        {
          product: 'Nexora Pro',
          attributeType: 'PRICE',
          attributeName: 'Subscription Price',
          previousValue: '₹999',
          newValue: isPriceDrop ? '₹799' : '₹999',
          unit: 'Per user',
          billingPeriod: 'Monthly',
          changeType: isPriceDrop ? 'MODIFIED' : 'UNCHANGED',
          reverificationRequired: isPriceDrop,
          severity: isPriceDrop ? 'HIGH' : 'LOW',
          summary: isPriceDrop
            ? 'Price changed from ₹999 to ₹799 per user monthly for Nexora Pro'
            : 'Price retained at ₹999 monthly',
          previousStatus: 'VERIFIED',
          newStatus: isPriceDrop ? 'VIOLATION' : 'VERIFIED',
        },
      ],
      totalClaimsChanged: isPriceDrop ? 1 : 0,
      reverificationRequired: isPriceDrop,
      diffSummary: isPriceDrop
        ? `Detected 1 claim change between Revision #${fromRev} and #${toRev}. Re-verification required due to factual/pricing attribute modification.`
        : `No substantive claim or attribute changes detected between Revision #${fromRev} and #${toRev}.`,
    }
  },
  async getAudit(id) {
    const user = me()
    const s = subs.get(id)
    if (user.role === 'CREATOR' && s && s.submittedBy !== user.id) {
      throw new ApiError('Creators are only permitted to access their own audit history.', 403)
    }
    return structuredClone(audits.get(id) ?? [])
  },
  async listGlobalAudit() {
    const user = me()

    if (currentOrgId !== DEFAULT_NEXORA_ORG_ID) {
      const orgAudits = mockOrgAudits.get(currentOrgId) ?? []
      const subAudits: AuditEntry[] = []
      audits.forEach((list, subId) => {
        const sub = subs.get(subId)
        if (sub && sub.organisationId === currentOrgId) {
          if (user.role === 'CREATOR' && sub.submittedBy !== user.id) return
          list.forEach((entry) => {
            subAudits.push({
              ...entry,
              resourceName: sub.title ?? 'Content Submission',
              departmentName: sub.departmentName ?? 'Marketing',
            })
          })
        }
      })
      return [...orgAudits, ...subAudits].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    }

    if (user.role === 'DEPT_MANAGER') {
      const deptAudits: AuditEntry[] = []
      audits.forEach((list, subId) => {
        const sub = subs.get(subId)
        if (sub && sub.departmentId === user.departmentId) {
          list.forEach((entry) => {
            deptAudits.push({
              ...entry,
              resourceName: sub.title ?? 'Content Submission',
              departmentName: sub.departmentName ?? user.departmentName ?? 'Marketing',
            })
          })
        }
      })
      return deptAudits.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    }

    const all: AuditEntry[] = []

    // 1. Content & Submissions audit actions
    audits.forEach((list, subId) => {
      const sub = subs.get(subId)
      if (user.role === 'CREATOR' && sub && sub.submittedBy !== user.id) {
        return
      }
      list.forEach((entry) => {
        all.push({
          ...entry,
          resourceName: sub?.title ?? 'Content Submission',
          departmentName: sub?.departmentName ?? 'Marketing',
        })
      })
    })

    // 2. Knowledge Document governance audit actions (for Admins, Reviewers, Managers)
    if (user.role !== 'CREATOR') {
      docAudits.forEach((list, docId) => {
        const doc = MOCK_DOCS.find((d) => d.id === docId)
        list.forEach((entry) => {
          all.push({
            ...entry,
            documentId: docId,
            resourceName: doc?.name ?? 'Knowledge Document',
            departmentName: doc?.departmentName ?? 'Organisation-wide',
          })
        })
      })

      // 3. User & Permission audit actions
      all.push(...userAudits)
    }

    return all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  },
  async listDocuments(filters?: { departmentId?: string; status?: string; tier?: string; category?: string }) {
    let res = MOCK_DOCS.filter((d) => (d.organisationId ?? DEFAULT_NEXORA_ORG_ID) === currentOrgId)
    if (filters?.category) {
      res = res.filter((d) => d.category === filters.category)
    }
    if (filters?.status) {
      res = res.filter((d) => d.approvalStatus === filters.status)
    }
    if (filters?.tier) {
      res = res.filter((d) => d.authorityTier === filters.tier)
    }
    return res
  },
  async getDocumentChunks(id) {
    if (id === 'dc000008-0000-0000-0000-000000000008') {
      return [
        { id: `${id}-c1`, documentId: id, chunkIndex: 0, content: 'Nexora Brand Personality, Tone, and Voice Standards: Brand Personality: Nexora is strictly defined as professional, trustworthy, helpful, and approachable. Tone and Voice: Our communication voice must be consistently respectful, confident, clear, and customer-focused across all marketing copy, sales documents, and public statements. Writing Style: Communicate with formality and precision. Avoid confusing technical jargon, ungrounded superlatives, and passive bureaucratic phrasing. Always prioritize actionable, clear, and direct explanations.', pageNumber: 1, hasEmbedding: true },
        { id: `${id}-c2`, documentId: id, chunkIndex: 1, content: 'Prohibited Language and Conduct Guidelines: Insults, offensive expressions, aggressive language, and disrespectful communication are strictly prohibited. Unacceptable Example: "Our competitor\'s junk software is a scam and anyone using it is foolish." Approved Example: "Nexora Pro delivers 99.9% verified uptime with enterprise governance, helping teams transition from legacy spreadsheets with ease." Unacceptable Example: "Buy today or regret it immediately." Approved Example: "Explore how Nexora Pro streamlines brand assurance for your enterprise." Slogans and Messaging Pillars: Official Slogan: "Create with confidence. Publish with consistency." Official Positioning: Nexora Technologies is the pioneer in deterministic brand-governance infrastructure.', pageNumber: 2, hasEmbedding: true },
        { id: `${id}-c3`, documentId: id, chunkIndex: 2, content: 'Visual Standards and Digital Accessibility (WCAG 2.1 AA): Logo Usage: The Nexora monogram ("CL" monogram) requires clear space equal to 50% of its height on all sides. Minimum reproduction height is 24px digital and 12mm print. Never recolour, distort, stretch, or rotate the logo. Brand Colour Palette: Deep Navy (#0A1F36 - Primary), Brand Teal (#0F766E - Secondary), Light Teal (#5EEAD4 - Accent), Canvas Slate (#F8FAFC). Typography: Inter (UI/Body) and Plus Jakarta Sans (Headings). Digital Accessibility: All digital content must meet WCAG 2.1 AA contrast standards (minimum 4.5:1 text-to-background contrast ratio). All images and graphics require descriptive alternative text (alt text). Form controls and interactive elements must feature visible high-contrast focus rings.', pageNumber: 3, hasEmbedding: true },
      ]
    }
    if (id === 'dc000009-0000-0000-0000-000000000009') {
      return [
        { id: `${id}-c1`, documentId: id, chunkIndex: 0, content: 'Approved Promotional Claims Register: The following promotional claims are officially approved for commercial and marketing use: (1) "99.9% guaranteed uptime SLA backed by 24/7 dedicated enterprise support" — Supporting Evidence: Documented infrastructure telemetry and SLA commitment in Product Master Catalogue v4.2. (2) "Certified SOC 2 Type II, ISO 27001, and fully GDPR compliant" — Supporting Evidence: Independent third-party security audit reports issued Q3 2026. (3) "System throughput supports 50,000 document governance verifications per hour" — Supporting Evidence: Official enterprise load-testing benchmark report certified by engineering. (4) "Military-grade AES-256 encryption at rest and TLS 1.3 in transit" — Supporting Evidence: Architecture security specification document.', pageNumber: 1, hasEmbedding: true },
        { id: `${id}-c2`, documentId: id, chunkIndex: 1, content: 'Qualified Claims vs Unsupported & Prohibited Claims: Claims Requiring Qualifications: (1) Speed and efficiency claims such as "up to 2x faster verification" must always include the mandatory qualification: "when compared to traditional manual review of 50+ page documents; certified by internal productivity benchmark study". (2) Volume pricing claims must specify: "applicable exclusively to enterprise contracts exceeding 100 seats". Prohibited & Unsupported Claims: Claims promising absolute, unsubstantiated guarantees (e.g., "100% error-free guarantee", "foolproof compliance", "zero risk guaranteed", or "flawless brand protection") are strictly prohibited under brand governance. Unsupported superiority claims (e.g., "the only real AI brand solution on Earth" or "infinitely superior to all competitors") are prohibited without certified independent third-party market validation.', pageNumber: 2, hasEmbedding: true },
      ]
    }
    if (id === 'dc000010-0000-0000-0000-000000000010') {
      return [
        { id: `${id}-c1`, documentId: id, chunkIndex: 0, content: 'Official Product Names and Terminology Guide: Official Product Names: The primary brand governance offering must always be named "Nexora Pro" or "Nexora Pro Elite". Strictly prohibited product names include "Nexora Standard", "Nexora Lite", "Nexora Basic", "Nexora App", or "The Nexora Tool". Approved Core Terminology: Use "Brand Governance Engine", "Deterministic Authority Hierarchy", "Evidence-Backed Verification", "Automated Compliance Audit", and "Immutable Governance Ledger". Prohibited Informal Terminology: Do not use informal, colloquial, or punitive terms such as "AI Judge", "Grammar Cop", "Cheat Checker", or "Fact Bot". Refer instead to "Automated Verification" or "Authorised Human Reviewer".', pageNumber: 1, hasEmbedding: true },
        { id: `${id}-c2`, documentId: id, chunkIndex: 1, content: 'Official Corporate Descriptions and Messaging Pillars: 25-Word Official Description: "Nexora Technologies provides enterprise-grade AI brand governance platforms that deterministically audit content claims against authoritative multi-tier corporate guidelines before publication." 50-Word Official Boilerplate: "Founded to safeguard organisational reputation, Nexora Technologies builds deterministic brand-governance infrastructure. Its flagship platform, ClaimLedger, enables content creators and brand reviewers to verify marketing copy, sales proposals, and corporate communications against strict hierarchical standards in real time." Core Messaging Pillars: (1) Deterministic Authority: Multi-tier hierarchy ensures company-wide truth supersedes departmental variants. (2) Seamless Workflow: Instant feedback empowers creators while preserving reviewer authority. (3) Immutable Auditability: Cryptographic logs ensure regulatory compliance.', pageNumber: 2, hasEmbedding: true },
      ]
    }
    if (id === 'dc000002-0000-0000-0000-000000000002') {
      return [
        { id: `${id}-c1`, documentId: id, chunkIndex: 0, content: 'Nexora Pro Corporate Sales Proposal (v2.1): Authorized Tier 2 exception specifically negotiated for Acme Corp enterprise agreement. Approved deal price is ₹899 per user per month billed annually (reflecting an approved 10% volume discount from the Tier 1 Master Catalogue base rate of ₹999). Approval conditions: Valid exclusively for Acme Corp account contracts with minimum 100 licensed seats, executed between 2026-01-01 and 2026-12-31. Department scope: Sales Department. Product scope: Nexora Pro. This departmental exception is strictly scoped to Acme Corp and does not alter the universal master price of ₹999 for other accounts.', pageNumber: 1, hasEmbedding: true },
        { id: `${id}-c2`, documentId: id, chunkIndex: 1, content: 'Acme Corp Service Level Agreement & Deployment Scope: Deployment includes dedicated enterprise onboarding, 99.5% uptime commitment, and priority support routing. Security: All client data is segregated within tenant partitions with AES-256 encryption. Validity: This contract exception expires on 31 December 2026, after which standard Tier 1 catalogue renewal pricing applies.', pageNumber: 2, hasEmbedding: true },
      ]
    }
    if (id === 'dc000003-0000-0000-0000-000000000003') {
      return [
        { id: `${id}-c1`, documentId: id, chunkIndex: 0, content: 'Nexora Pro Official Master Specifications: The authoritative enterprise subscription price for Nexora Pro is ₹999 per month (or billed annually). All pricing includes guaranteed 99.9% uptime SLA with 24/7 dedicated enterprise support. Effective date: 01 November 2026. This catalogue is the sole authoritative corporate source of truth for Nexora Pro pricing.', pageNumber: 1, hasEmbedding: true },
        { id: `${id}-c2`, documentId: id, chunkIndex: 1, content: 'Security and Compliance Certification: Nexora Pro is certified SOC 2 Type II, ISO 27001, and fully GDPR compliant. High-performance AES-256 encryption is enforced at rest and TLS 1.3 in transit. Brand governance audit trails are preserved immutably for 7 years. System throughput supports 50,000 document governance verifications per hour.', pageNumber: 2, hasEmbedding: true },
      ]
    }
    if (id === 'dc000004-0000-0000-0000-000000000004') {
      return [
        { id: `${id}-c1`, documentId: id, chunkIndex: 0, content: 'Nexora Brand Guidelines - Product Nomenclature and Messaging: The official product name is strictly "Nexora Pro" or "Nexora Pro Elite". Unapproved informal variant names such as "Nexora Standard", "Nexora Lite", or "Nexora Basic" are brand terminology violations. Brand tone must remain authoritative, professional, and factual.', pageNumber: 1, hasEmbedding: true },
        { id: `${id}-c2`, documentId: id, chunkIndex: 1, content: 'Performance and Promotional Claims: Any claim asserting performance improvements (such as "100% faster", "fastest solution", or "2x speedup") must cite an approved certified laboratory benchmark study. Unsupported superlative claims are strictly prohibited without compliance sign-off.', pageNumber: 2, hasEmbedding: true },
      ]
    }
    if (id === 'dc000005-0000-0000-0000-000000000005') {
      return [
        { id: `${id}-c1`, documentId: id, chunkIndex: 0, content: 'Nexora Regional Remote Work and Compensation Addendum (2026): Base salaries and remote worker allowances are calibrated according to local economic tier indices. Remote employees in Tier A metro locations receive benchmark compensation, while satellite regional roles are subject to approved geographic parity factors. Department Scope: HR & Compensation. Product Scope: All Products / Universal Workforce.', pageNumber: 1, hasEmbedding: true },
        { id: `${id}-c2`, documentId: id, chunkIndex: 1, content: 'Mandatory Adjustment Clauses: Compensation bands and living adjustments must reflect documented cost-of-living differentials approved by the executive remuneration committee. Effective from 2026-11-01 to 2027-10-31.', pageNumber: 2, hasEmbedding: true },
      ]
    }
    if (id === 'dc000001-0000-0000-0000-000000000001') {
      return [
        { id: `${id}-c1`, documentId: id, chunkIndex: 0, content: 'Nexora Pro Legacy Promotional Brochure: Introductory promotional launch rate is ₹799 per month. Target system uptime is 99.0%. SUPERSEDED STATUS: This brochure was retired on 30 June 2026 and is no longer valid. Superseded by Product Master Catalogue v4.2.', pageNumber: 1, hasEmbedding: true },
      ]
    }
    if (id === 'dc000006-0000-0000-0000-000000000006') {
      return [
        { id: `${id}-c1`, documentId: id, chunkIndex: 0, content: 'Nexora Q4 Social Media & APAC Influencer Copywriting Guide: For short-form social posts, refer to Nexora Pro as an enterprise AI governance engine. Any mention of price must state the official ₹999/month rate.', pageNumber: 1, hasEmbedding: true },
      ]
    }
    if (id === 'dc000007-0000-0000-0000-000000000007') {
      return [
        { id: `${id}-c1`, documentId: id, chunkIndex: 0, content: 'Nexora APAC Promotional Partner Discount Scheme (2025 - Outdated): Regional resellers may quote an introductory discounted tier of ₹699/user/month upon executive signoff. REJECTED: Contains outdated promotional discount rate conflicting with Tier 1 Master Catalogue pricing.', pageNumber: 1, hasEmbedding: true },
      ]
    }
    return [
      { id: `${id}-c1`, documentId: id, chunkIndex: 0, content: 'Authoritative knowledge base document registered in ClaimLedger.', pageNumber: 1, hasEmbedding: true },
    ]
  },
  async getDocumentAudit(id) {
    return docAudits.get(id) ?? [
      {
        id: `aud-${id}`,
        actorName: 'Arjun Sharma',
        actorEmail: 'admin@nexora.com',
        actorRole: 'ADMIN',
        action: 'KNOWLEDGE_UPLOADED',
        comment: 'Initial document upload and indexing.',
        createdAt: new Date().toISOString(),
      },
    ]
  },
  getDocumentFileUrl(id: string, download = false) {
    const rawUrl = (import.meta.env.VITE_API_URL as string | undefined) || ''
    const base = rawUrl.endsWith('/api') ? rawUrl : rawUrl ? `${rawUrl.replace(/\/$/, '')}/api` : '/api'
    return `${base}/documents/${id}/file${download ? '?download=true' : ''}`
  },
  async uploadDocument(formData: FormData) {
    await wait(600)
    const name = (formData.get('name') as string) || 'New_Document.pdf'
    const category = (formData.get('category') as any) || 'BRAND'
    const authorityTier = (formData.get('authorityTier') as any) || 'TIER_2'
    const doc: KnowledgeDoc = {
      id: `kd-${Date.now()}`,
      name,
      category,
      approvalStatus: 'APPROVED',
      authorityTier,
      version: (formData.get('version') as string) || 'v1.0',
      productScope: (formData.get('productScope') as string) || 'ALL',
      region: (formData.get('region') as string) || 'GLOBAL',
      channel: (formData.get('channel') as string) || 'ALL',
      organisationId: currentOrgId,
      chunkCount: 2,
      createdAt: new Date().toISOString(),
    }
    MOCK_DOCS.unshift(doc)
    if (currentOrgId !== DEFAULT_NEXORA_ORG_ID) {
      const list = mockOrgAudits.get(currentOrgId) ?? []
      list.unshift({
        id: `aud-${Date.now()}`,
        actorName: me().fullName,
        actorEmail: me().email,
        actorRole: me().role,
        action: 'KNOWLEDGE_UPLOADED',
        resourceName: doc.name,
        departmentName: 'Organisation-wide',
        comment: `Uploaded and indexed document '${doc.name}' (${doc.authorityTier}).`,
        createdAt: new Date().toISOString(),
      })
      mockOrgAudits.set(currentOrgId, list)
    }
    saveMockState()
    return structuredClone(doc)
  },
  async updateDocumentStatus(id, status, reason) {
    const doc = MOCK_DOCS.find((d) => d.id === id)
    if (doc) {
      const prevStatus = doc.approvalStatus
      doc.approvalStatus = status as any

      // Record audit
      const list = docAudits.get(id) ?? []
      list.push({
        id: `aud-${Date.now()}`,
        actorName: 'Asha Rao',
        actorEmail: 'admin@nexora.com',
        actorRole: 'ADMIN',
        action: status === 'APPROVED' ? 'KNOWLEDGE_APPROVED' : status === 'SUPERSEDED' ? 'KNOWLEDGE_SUPERSEDED' : 'KNOWLEDGE_WITHDRAWN',
        comment: reason || `Document status changed from ${prevStatus} to ${status}.`,
        createdAt: new Date().toISOString(),
      })
      docAudits.set(id, list)
      saveMockState()

      return structuredClone(doc)
    }
    return { id, name: 'Document.pdf', approvalStatus: status as any, authorityTier: 'TIER_2' as const, version: 'v1.0', chunkCount: 1, createdAt: new Date().toISOString() }
  },
  async updateDocumentAuthority(id, req) {
    const doc = MOCK_DOCS.find((d) => d.id === id)
    if (doc) {
      if (req.authorityTier) doc.authorityTier = req.authorityTier as any
      if (req.departmentId !== undefined) doc.departmentId = req.departmentId
      if (req.productScope !== undefined) doc.productScope = req.productScope
      if (req.category !== undefined) doc.category = req.category as any
      if (req.version !== undefined) doc.version = req.version
      if (req.effectiveDate !== undefined) doc.effectiveDate = req.effectiveDate
      if (req.expiryDate !== undefined) doc.expiryDate = req.expiryDate
      if (req.region !== undefined) doc.region = req.region
      if (req.channel !== undefined) doc.channel = req.channel

      const list = docAudits.get(id) ?? []
      list.push({
        id: `aud-${Date.now()}`,
        actorName: 'Asha Rao',
        actorEmail: 'admin@nexora.com',
        actorRole: 'ADMIN',
        action: 'KNOWLEDGE_TIER_CHANGED',
        comment: `Updated authority tier to ${req.authorityTier || doc.authorityTier} and scope parameters.`,
        createdAt: new Date().toISOString(),
      })
      docAudits.set(id, list)
      saveMockState()

      return structuredClone(doc)
    }
    return { id, name: 'Document.pdf', approvalStatus: 'APPROVED' as const, authorityTier: (req.authorityTier as any) || 'TIER_1', version: 'v1.0', chunkCount: 1, createdAt: new Date().toISOString() }
  },
  async supersedeDocument(oldDocId, supersededByDocId) {
    const oldDoc = MOCK_DOCS.find((d) => d.id === oldDocId)
    const newDoc = MOCK_DOCS.find((d) => d.id === supersededByDocId)
    if (oldDoc) {
      oldDoc.approvalStatus = 'SUPERSEDED'
      const list = docAudits.get(oldDocId) ?? []
      list.push({
        id: `aud-${Date.now()}`,
        actorName: 'Asha Rao',
        actorEmail: 'admin@nexora.com',
        actorRole: 'ADMIN',
        action: 'KNOWLEDGE_SUPERSEDED',
        comment: `Superseded by active version '${newDoc?.name ?? supersededByDocId}' (${newDoc?.version ?? 'new'}).`,
        createdAt: new Date().toISOString(),
      })
      docAudits.set(oldDocId, list)
      saveMockState()
      return structuredClone(oldDoc)
    }
    return { id: oldDocId, name: 'Document.pdf', approvalStatus: 'SUPERSEDED' as const, authorityTier: 'TIER_3' as const, version: 'v1.0', chunkCount: 1, createdAt: new Date().toISOString() }
  },
  async listUsers() {
    return USERS.filter((u) => (u.organisationId ?? DEFAULT_NEXORA_ORG_ID) === currentOrgId).map(strip)
  },
  async createUser(req) {
    await wait(60)
    const cleanEmail = req.email.trim().toLowerCase()
    if (USERS.some((u) => u.email.toLowerCase() === cleanEmail && (u.organisationId ?? DEFAULT_NEXORA_ORG_ID) === currentOrgId)) {
      throw new ApiError('Email already exists in this organisation.', 400)
    }
    const newUser: User & { password: string } = {
      id: `u-${seq++}`,
      email: cleanEmail,
      fullName: req.fullName,
      role: req.role as any,
      departmentId: req.departmentId ?? null,
      departmentName: deptName(req.departmentId),
      organisationId: currentOrgId,
      isActive: true,
      canApproveKnowledge: req.canApproveKnowledge ?? (req.role === 'ADMIN'),
      createdAt: new Date().toISOString(),
      password: 'Demo@1234',
    }
    USERS.push(newUser)
    const actor = me()
    const audit: AuditEntry = {
      id: `ua-${Date.now()}`,
      actorName: actor.fullName,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'USER_CREATED',
      resourceName: `${newUser.fullName} (${newUser.email})`,
      departmentName: newUser.departmentName ?? 'Organisation-wide',
      comment: `Created user ${newUser.fullName} with ${newUser.role} role.`,
      createdAt: new Date().toISOString(),
    }
    if (currentOrgId === DEFAULT_NEXORA_ORG_ID) {
      userAudits.push(audit)
    } else {
      const list = mockOrgAudits.get(currentOrgId) ?? []
      list.unshift(audit)
      mockOrgAudits.set(currentOrgId, list)
    }
    saveMockState()
    return strip(newUser)
  },
  async updateUser(id, req) {
    const u = USERS.find((x) => x.id === id)
    if (u) {
      if (req.role) u.role = req.role as any
      if (req.departmentId !== undefined) {
        u.departmentId = req.departmentId
        u.departmentName = deptName(req.departmentId)
      }
      if (req.isActive !== undefined) u.isActive = req.isActive
      if (req.canApproveKnowledge !== undefined) u.canApproveKnowledge = req.canApproveKnowledge

      userAudits.push({
        id: `ua-${Date.now()}`,
        actorName: 'Asha Rao',
        actorEmail: 'admin@nexora.com',
        actorRole: 'ADMIN',
        action: 'USER_UPDATED',
        resourceName: `${u.fullName} (${u.email})`,
        departmentName: u.departmentName ?? 'Organisation-wide',
        comment: `Updated user permissions (Role: ${u.role}, Knowledge Approver: ${u.canApproveKnowledge}).`,
        createdAt: new Date().toISOString(),
      })
      saveMockState()

      return strip(u)
    }
    throw new ApiError('User not found', 404)
  },
  async toggleUserStatus(id) {
    const u = USERS.find((x) => x.id === id)
    if (u) {
      u.isActive = !u.isActive
      userAudits.push({
        id: `ua-${Date.now()}`,
        actorName: 'Asha Rao',
        actorEmail: 'admin@nexora.com',
        actorRole: 'ADMIN',
        action: 'USER_STATUS_TOGGLED',
        resourceName: `${u.fullName} (${u.email})`,
        departmentName: u.departmentName ?? 'Organisation-wide',
        comment: `User account status set to ${u.isActive ? 'ACTIVE' : 'SUSPENDED'}.`,
        createdAt: new Date().toISOString(),
      })
      saveMockState()
      return strip(u)
    }
    throw new ApiError('User not found', 404)
  },
  async getInsights(filters) {
    const allSubs = Array.from(subs.values()).filter(
      (s) => (s.organisationId ?? DEFAULT_NEXORA_ORG_ID) === currentOrgId
    )
    const filteredSubs = filters?.departmentId
      ? allSubs.filter((s) => s.departmentId === filters.departmentId)
      : allSubs

    const allClaims = filteredSubs.flatMap((s) => s.claims ?? [])
    const totalClaims = allClaims.length
    const verifiedClaims = allClaims.filter((c) => c.verificationStatus === 'VERIFIED').length
    const violationClaims = allClaims.filter((c) => c.verificationStatus === 'VIOLATION').length
    const unverifiedClaims = allClaims.filter((c) => c.verificationStatus === 'UNVERIFIED').length
    const conflictClaims = allClaims.filter((c) => c.verificationStatus === 'CONFLICT').length

    const flaggedSubmissions = filteredSubs.filter(
      (s) => s.status === 'FLAGGED' || s.status === 'CHANGES_REQUESTED' || s.status === 'REJECTED'
    ).length
    const approvedSubmissions = filteredSubs.filter((s) => s.status === 'APPROVED').length

    const now = new Date()
    const sixtyDaysLater = new Date(Date.now() + 60 * 86400000)

    const orgDocs = MOCK_DOCS.filter((d) => (d.organisationId ?? DEFAULT_NEXORA_ORG_ID) === currentOrgId)
    const activeDocs = orgDocs.filter((d) => d.approvalStatus === 'APPROVED').length
    const expiredDocs = orgDocs.filter(
      (d) => d.approvalStatus === 'EXPIRED' || (d.expiryDate && new Date(d.expiryDate) < now)
    ).length
    const expiringSoonDocs = orgDocs.filter(
      (d) =>
        d.approvalStatus === 'APPROVED' &&
        d.expiryDate &&
        new Date(d.expiryDate) >= now &&
        new Date(d.expiryDate) <= sixtyDaysLater
    ).length

    const currentDepts = mockOrgDepartments.get(currentOrgId) ?? DEPARTMENTS

    if (currentOrgId !== DEFAULT_NEXORA_ORG_ID && filteredSubs.length === 0) {
      return {
        overview: {
          totalSubmissions: 0,
          flaggedSubmissions: 0,
          approvedSubmissions: 0,
          totalClaims: 0,
          verifiedClaims: 0,
          violationClaims: 0,
          unverifiedClaims: 0,
          conflictClaims: 0,
          complianceRate: 100.0,
          activeDocuments: activeDocs,
          expiredDocuments: expiredDocs,
          expiringSoonDocuments: expiringSoonDocs,
        },
        violationCategories: [],
        departmentBreakdown: currentDepts.map((dept) => ({
          departmentId: dept.id,
          departmentName: dept.name,
          totalSubmissions: 0,
          flaggedSubmissions: 0,
          approvedSubmissions: 0,
          cleanRate: 100.0,
          primaryFrictionPoint: 'No submissions yet',
        })),
        complianceTrends: [],
        repeatedIssues: [],
        guidelineHealthIssues: [],
        recommendations: [],
      }
    }

    const complianceRate = totalClaims > 0 ? Math.round((verifiedClaims / totalClaims) * 1000) / 10 : 100.0

    const totalIssues = violationClaims + unverifiedClaims + conflictClaims

    const priceClaims = allClaims.filter((c) => c.claimType === 'PRICE' && c.verificationStatus !== 'VERIFIED')
    const promoClaims = allClaims.filter((c) => c.claimType === 'PROMOTION' && c.verificationStatus !== 'VERIFIED')
    const factClaims = allClaims.filter((c) => c.claimType === 'FACTUAL' && c.verificationStatus !== 'VERIFIED')
    const termClaims = allClaims.filter((c) => c.claimType === 'TERMINOLOGY' && c.verificationStatus !== 'VERIFIED')

    const violationCategories: GovernanceInsights['violationCategories'] = [
      {
        category: 'PRICE',
        label: 'Pricing Inconsistencies',
        count: priceClaims.length,
        percentage: totalIssues > 0 ? Math.round((priceClaims.length / totalIssues) * 1000) / 10 : 50.0,
        severity: 'HIGH',
        description: 'Discrepancies against Tier 1 Master Product Catalogue (₹799/₹899 cited instead of ₹999).',
        sampleClaim: priceClaims[0]?.claimText ?? '₹799 per month',
      },
      {
        category: 'PROMOTION',
        label: 'Unsubstantiated Superlatives',
        count: promoClaims.length,
        percentage: totalIssues > 0 ? Math.round((promoClaims.length / totalIssues) * 1000) / 10 : 25.0,
        severity: 'MEDIUM',
        description: 'Subjective superlatives ("fastest", "#1") lacking authoritative benchmark citations.',
        sampleClaim: promoClaims[0]?.claimText ?? 'fastest platform around',
      },
      {
        category: 'FACTUAL',
        label: 'Policy Misalignment',
        count: factClaims.length,
        percentage: totalIssues > 0 ? Math.round((factClaims.length / totalIssues) * 1000) / 10 : 25.0,
        severity: 'HIGH',
        description: 'Factual assertions conflicting with internal HR or operational compensation guidelines.',
        sampleClaim: factClaims[0]?.claimText ?? 'guarantees 100% remote compensation parity',
      },
      {
        category: 'TERMINOLOGY',
        label: 'Brand Terminology Drift',
        count: termClaims.length,
        percentage: totalIssues > 0 ? Math.round((termClaims.length / totalIssues) * 1000) / 10 : 0.0,
        severity: 'LOW',
        description: 'Use of non-standard branding nomenclature or obsolete product trademarks.',
        sampleClaim: 'No active terminology drift recorded',
      },
    ]

    const departmentBreakdown: GovernanceInsights['departmentBreakdown'] = currentDepts.map((dept) => {
      const deptSubs = allSubs.filter((s) => s.departmentId === dept.id)
      const total = deptSubs.length
      const flagged = deptSubs.filter(
        (s) => s.status === 'FLAGGED' || s.status === 'CHANGES_REQUESTED' || s.status === 'REJECTED'
      ).length
      const approved = deptSubs.filter((s) => s.status === 'APPROVED').length
      const cleanRate = total > 0 ? Math.round(((total - flagged) / total) * 1000) / 10 : 100.0

      let friction = 'Low friction'
      if (dept.name === 'Sales') friction = 'Tier 2 discount proposal conflicts vs Master Catalog'
      else if (dept.name === 'Marketing') friction = 'Outdated price mentions (₹799) & unverified superlatives'
      else if (dept.name === 'HR') friction = 'Regional wage parity claims vs cost-of-living policy'

      return {
        departmentId: dept.id,
        departmentName: dept.name,
        totalSubmissions: total,
        flaggedSubmissions: flagged,
        approvedSubmissions: approved,
        cleanRate,
        primaryFrictionPoint: friction,
      }
    })

    const complianceTrends: GovernanceInsights['complianceTrends'] = [
      { period: '4 Weeks Ago', verified: 2, flagged: 3, changesRequested: 2, approved: 1 },
      { period: '3 Weeks Ago', verified: 4, flagged: 2, changesRequested: 1, approved: 3 },
      { period: '2 Weeks Ago', verified: 5, flagged: 2, changesRequested: 2, approved: 4 },
      { period: 'Last Week', verified: 6, flagged: 1, changesRequested: 1, approved: 5 },
      {
        period: 'Current Week',
        verified: Math.max(verifiedClaims, 3),
        flagged: Math.max(flaggedSubmissions, 2),
        changesRequested: 1,
        approved: Math.max(approvedSubmissions, 2),
      },
    ]

    const repeatedIssues: GovernanceInsights['repeatedIssues'] = [
      {
        id: 'iss-1',
        issueTitle: 'Quoting Legacy ₹799 Subscription Rate',
        category: 'PRICE',
        occurrenceCount: 2,
        affectedDepartment: 'Marketing',
        rootCause: 'Creators relying on superseded 2025 brochures instead of Product Master Catalogue v4.2.',
        ruleReference: 'Product Master Catalogue v4.2 (Tier 1)',
      },
      {
        id: 'iss-2',
        issueTitle: 'Unqualified APAC Enterprise ₹899 Quote',
        category: 'PRICE',
        occurrenceCount: 1,
        affectedDepartment: 'Sales',
        rootCause: 'Using deal-specific proposal rates in general customer-facing communications without executive approval.',
        ruleReference: 'Nexora Sales Proposal v2.1 (Tier 2)',
      },
      {
        id: 'iss-3',
        issueTitle: 'Unsubstantiated "Fastest Platform" Superlative',
        category: 'PROMOTION',
        occurrenceCount: 1,
        affectedDepartment: 'Marketing',
        rootCause: 'Promotional superlatives included without embedding official technical benchmark whitepapers into ClaimLedger.',
        ruleReference: 'Brand Guidelines v2.0 (Tier 1)',
      },
      {
        id: 'iss-4',
        issueTitle: 'Worldwide Remote Parity Guarantee',
        category: 'FACTUAL',
        occurrenceCount: 1,
        affectedDepartment: 'HR',
        rootCause: 'Promising uniform wage parity that contradicts regional cost-of-living index bands.',
        ruleReference: 'Regional Compensation Addendum 2026 (Tier 2)',
      },
    ]

    const guidelineHealthIssues: GovernanceInsights['guidelineHealthIssues'] = [
      {
        id: 'gh-1',
        title: 'Pricing Contradiction: Tier 1 Master Catalogue vs Tier 2 Sales Proposal',
        issueType: 'CONFIRMED_CONFLICT',
        severity: 'HIGH',
        verificationNature: 'CONFIRMED_CONTRADICTION',
        description:
          'Product Master Catalogue v4.2 establishes ₹999/month as the authoritative price. However, Nexora Sales Proposal v2.1 lists ₹899/month without customer or deal qualification criteria.',
        documentNames: ['Product_Master_Catalogue_v4.2.pdf', 'Nexora_Sales_Proposal_v2.pdf'],
        conflictingExcerpts:
          'Master: "Nexora Pro — ₹999 per user per month, billed annually." vs Proposal: "Special proposal price: ₹899 per user per month."',
        affectedSubmissionsCount: 2,
        recommendedAction:
          'Add explicit deal-eligibility constraints to Sales Proposal v2.1 or supersede it with standard pricing.',
      },
      {
        id: 'gh-2',
        title: 'Remote Compensation Scope Ambiguity',
        issueType: 'POTENTIAL_AMBIGUITY',
        severity: 'MEDIUM',
        verificationNature: 'REQUIRES_HUMAN_REVIEW',
        description:
          'General talent guidelines encourage messaging around competitive global parity, whereas Regional Compensation Addendum mandates geographic index bands.',
        documentNames: ['Brand_Guidelines_v2.pdf', 'Nexora_Regional_Compensation_Addendum_2026.pdf'],
        conflictingExcerpts:
          'Brand Guide: "We offer equal competitive opportunities worldwide." vs Addendum: "Salaries are strictly adjusted according to regional index tiers."',
        affectedSubmissionsCount: 1,
        recommendedAction:
          'Clarify HR copy rules in Brand Guidelines to instruct creators to use "region-adjusted competitive compensation".',
      },
      {
        id: 'gh-3',
        title: 'Missing Knowledge: Benchmark Whitepaper for Speed & Uptime Claims',
        issueType: 'KNOWLEDGE_GAP',
        severity: 'MEDIUM',
        verificationNature: 'ACTION_REQUIRED',
        description:
          'Marketing copywriters frequently submit claims claiming "fastest platform" and "99.99% uptime", but no technical benchmark document has been uploaded or approved in the Knowledge Base.',
        documentNames: ['Brand_Guidelines_v2.pdf'],
        conflictingExcerpts:
          'Zero approved documents in the Knowledge Base contain latency, performance, or benchmark verification chunks.',
        affectedSubmissionsCount: 2,
        recommendedAction:
          'Upload and approve the Nexora 2026 Engineering Performance Benchmark Report in the Knowledge Base.',
      },
      {
        id: 'gh-4',
        title: 'Document Expiry Alert: Nexora Sales Proposal v2.1 Expiring',
        issueType: 'EXPIRING_DOCUMENT',
        severity: 'LOW',
        verificationNature: 'ACTION_REQUIRED',
        description:
          'Nexora Sales Proposal v2.1 has an effective end date of 31 Dec 2026 and will expire in the next cycle.',
        documentNames: ['Nexora_Sales_Proposal_v2.pdf'],
        conflictingExcerpts:
          'Expiry Date: 2026-12-31. Document will cease to be authoritative after this date.',
        affectedSubmissionsCount: 1,
        recommendedAction:
          'Review and extend the validity or prepare Nexora Sales Proposal v3.0 for 2027.',
      },
    ]

    const recommendations: GovernanceInsights['recommendations'] = [
      {
        id: 'rec-1',
        title: 'Enforce Strict Scope Criteria on Sales Proposal v2.1',
        priority: 'HIGH',
        category: 'PRICE',
        problem:
          'Sales reps and creators cite ₹899 from the sales proposal as general pricing, violating the ₹999 Tier 1 Master price.',
        supportingRecords: ['Product_Master_Catalogue_v4.2.pdf', 'Nexora_Sales_Proposal_v2.pdf', 'Sub: APAC Expansion Proposal'],
        whyItMatters:
          'Inconsistent external pricing creates customer confusion, damages brand credibility, and leads to unauthorized discount commitments.',
        recommendedAction:
          'Authorize a scope amendment in Approval Management restricting the ₹899 rate exclusively to deals > 500 seats with executive sign-off.',
        actionType: 'CLARIFY_RULE',
      },
      {
        id: 'rec-2',
        title: 'Upload Official Performance Benchmark Whitepaper',
        priority: 'MEDIUM',
        category: 'PROMOTION',
        problem:
          'Claims citing "fastest platform" are repeatedly flagged as UNVERIFIED due to a missing knowledge source.',
        supportingRecords: ['Sub: Nexora Pro Q4 Price Validation Test', 'Sub: Nexora Pro Q4 Promotional Campaign'],
        whyItMatters:
          'Promotional claims without authoritative citations risk regulatory scrutiny under consumer protection and misleading advertising laws.',
        recommendedAction:
          'Ingest and vectorize the engineering benchmark whitepaper into the Products or Brand category.',
        actionType: 'UPDATE_DOCUMENT',
      },
      {
        id: 'rec-3',
        title: 'Update Recruitment Marketing Copy Guidelines',
        priority: 'MEDIUM',
        category: 'HR_POLICY',
        problem:
          'Global Talent brochures promise blanket wage parity, conflicting with local cost-of-living policies.',
        supportingRecords: ['Nexora_Regional_Compensation_Addendum_2026.pdf', 'Sub: Global Talent Acquisition Brochure'],
        whyItMatters:
          'Over-promising compensation terms during recruitment causes contractual discrepancies and employee dissatisfaction.',
        recommendedAction:
          'Publish an explicit phrasebook in Brand Guidelines v2.0 defining permitted phrases like "region-adjusted competitive packages".',
        actionType: 'REVIEW_GUIDELINE',
      },
      {
        id: 'rec-4',
        title: 'Retire Superseded 2025 Brochures Across Storage',
        priority: 'LOW',
        category: 'LIFECYCLE',
        problem:
          'Older documents like Nexora_Old_Brochure_v1.pdf remain referenced by creators accustomed to legacy materials.',
        supportingRecords: ['Nexora_Old_Brochure_v1.pdf'],
        whyItMatters:
          'Legacy collateral causes repeated submissions to fail deterministic checks, increasing reviewer workload.',
        recommendedAction:
          'Confirm supersession in Knowledge Base and notify creators that v1.0 is no longer valid.',
        actionType: 'RENEW_DOCUMENT',
      },
    ]

    return {
      overview: {
        totalSubmissions: filteredSubs.length,
        flaggedSubmissions,
        approvedSubmissions,
        totalClaims,
        verifiedClaims,
        violationClaims,
        unverifiedClaims,
        conflictClaims,
        complianceRate,
        activeDocuments: activeDocs,
        expiredDocuments: expiredDocs,
        expiringSoonDocuments: expiringSoonDocs,
      },
      violationCategories,
      departmentBreakdown,
      complianceTrends,
      repeatedIssues,
      guidelineHealthIssues,
      recommendations,
    }
  },
  getOrganisation: async () => {
    const org = mockOrganisations.get(currentOrgId) ?? orgProfile
    return structuredClone(org)
  },
  updateOrganisation: async (req) => {
    let org = mockOrganisations.get(currentOrgId) ?? { ...orgProfile }
    org = { ...org, ...req }
    mockOrganisations.set(currentOrgId, org)
    if (currentOrgId === DEFAULT_NEXORA_ORG_ID) {
      orgProfile = { ...org }
    }
    saveMockState()
    return structuredClone(org)
  },
  listDepartments: async () => {
    const depts = mockOrgDepartments.get(currentOrgId) ?? mockDepartments
    return structuredClone(depts)
  },
  createDepartment: async (req) => {
    const depts = mockOrgDepartments.get(currentOrgId) ?? []
    const newDept: DepartmentItem = {
      id: `dept-${Date.now()}`,
      name: req.name,
      code: (req.code || req.name.substring(0, 3)).toUpperCase(),
      description: req.description || '',
      isActive: true,
      userCount: 0,
      documentCount: 0,
    }
    depts.push(newDept)
    mockOrgDepartments.set(currentOrgId, depts)
    saveMockState()
    return structuredClone(newDept)
  },
  updateDepartment: async (id, req) => {
    const depts = mockOrgDepartments.get(currentOrgId) ?? []
    const idx = depts.findIndex((d) => d.id === id)
    if (idx === -1) throw new ApiError('Department not found', 404)
    depts[idx] = {
      ...depts[idx],
      name: req.name !== undefined ? req.name : depts[idx].name,
      code: req.code !== undefined ? req.code : depts[idx].code,
      description: req.description !== undefined ? req.description : depts[idx].description,
      isActive: req.isActive !== undefined ? req.isActive : depts[idx].isActive,
    }
    mockOrgDepartments.set(currentOrgId, depts)
    saveMockState()
    return structuredClone(depts[idx])
  },
  getAuthorityRules: async () => {
    return { ...mockAuthorityRules }
  },
  updateAuthorityRules: async (req) => {
    mockAuthorityRules = { ...req }
    saveMockState()
    return { ...mockAuthorityRules }
  },
  listCampaigns: async () => {
    return structuredClone(mockCampaigns)
  },
  registerCampaign: async (req: CampaignRequest) => {
    await wait(250)
    const existing = mockCampaigns.find((c) => c.code === req.code.toUpperCase())
    if (existing) throw new ApiError(`Campaign code '${req.code}' already exists in this organisation.`, 400)
    const today = new Date().toISOString().split('T')[0]
    const isActive = req.startDate <= today && today <= req.endDate
    const isExpired = today > req.endDate
    const newCampaign: Campaign = {
      id: `cam-${Date.now()}`,
      code: req.code.toUpperCase(),
      name: req.name,
      description: req.description,
      organisationId: DEFAULT_NEXORA_ORG_ID,
      departmentId: req.departmentId,
      allowedProductScope: req.allowedProductScope ?? 'Nexora Pro',
      allowedDiscountPrice: req.allowedDiscountPrice,
      startDate: req.startDate,
      endDate: req.endDate,
      isApproved: true,
      createdBy: 'u1',
      createdAt: new Date().toISOString(),
      isActive,
      isExpired,
      governanceNote: isActive
        ? `ACTIVE: Campaign exception window is open. Authorised discount: ${req.allowedDiscountPrice ?? 'N/A'} for ${req.allowedProductScope ?? 'Nexora Pro'}.`
        : isExpired
          ? 'EXPIRED: This campaign\'s exception window has closed.'
          : `UPCOMING: Campaign starts on ${req.startDate}.`,
    }
    mockCampaigns.push(newCampaign)
    saveMockState()
    return structuredClone(newCampaign)
  },
  validateCampaign: async (code: string) => {
    const today = new Date().toISOString().split('T')[0]
    const campaign = mockCampaigns.find((c) => c.code === code.toUpperCase())
    if (!campaign) {
      const result: CampaignValidationResult = {
        status: 'INVALID',
        campaignCode: code,
        message: `Campaign '${code}' is not registered for this organisation. A campaign code is a reference, not proof of permission.`,
      }
      return result
    }
    if (today > campaign.endDate) {
      return { status: 'EXPIRED', campaignCode: code, message: `Campaign '${code}' expired on ${campaign.endDate}. This exception is no longer applicable.`, campaign: structuredClone(campaign) } as CampaignValidationResult
    }
    if (today < campaign.startDate) {
      return { status: 'INVALID', campaignCode: code, message: `Campaign '${code}' has not started yet. Valid from ${campaign.startDate}.` } as CampaignValidationResult
    }
    return { status: 'VALID', campaignCode: code, message: `Campaign '${code}' is active and approved. Discount: ${campaign.allowedDiscountPrice}`, campaign: structuredClone(campaign) } as CampaignValidationResult
  },
  preFlightCheck: async (req: PreFlightRequest) => {
    const isLightweight = req.mode !== 'FULL'
    await wait(isLightweight ? 250 : 650)
    const today = new Date().toISOString().split('T')[0]
    const claims: PreFlightResponse['claims'] = []
    let violations = 0
    let verified = 0
    let conflicts = 0
    let unverified = 0

    // Campaign check
    if (req.campaignCode) {
      const code = req.campaignCode.toUpperCase().trim()
      const camp = mockCampaigns.find((c) => c.code === code)
      if (camp && today <= camp.endDate && today >= camp.startDate) {
        claims.push({
          claimText: `Campaign exception referenced: '${code}'`,
          claimType: 'PROMOTION',
          status: 'VERIFIED',
          explanation: `Campaign '${code}' is active and approved. Discount: ${camp.allowedDiscountPrice}`,
          authoritativeSource: 'Registered Campaign Governance',
        })
        verified++
      } else {
        claims.push({
          claimText: `Campaign exception referenced: '${code}'`,
          claimType: 'PROMOTION',
          status: 'VIOLATION',
          explanation: camp ? `Campaign '${code}' expired on ${camp.endDate}.` : `Campaign '${code}' is not registered.`,
          suggestedCorrection: 'Remove invalid campaign reference or register via Campaign Governance.',
          authoritativeSource: 'Registered Campaign Governance',
        })
        violations++
      }
    }

    const text = req.text
    if (/₹799|799/i.test(text)) {
      if (req.campaignCode?.toUpperCase() === 'DIWALI_SPECIAL') {
        claims.push({
          claimText: 'Nexora Pro priced at ₹799',
          claimType: 'PRICE',
          status: 'VERIFIED',
          explanation: 'Price ₹799 is approved under active DIWALI_SPECIAL campaign exception window.',
          authoritativeSource: 'Diwali Festive 2026 Addendum & Catalogue',
        })
        verified++
      } else {
        claims.push({
          claimText: 'Nexora Pro costs ₹799 per month',
          claimType: 'PRICE',
          status: 'VIOLATION',
          explanation: 'Authoritative Master Catalogue v4.2 requires Nexora Pro price to be ₹999/month. Unapproved discount detected.',
          suggestedCorrection: 'Change ₹799 to ₹999 per user per month.',
          authoritativeSource: 'Product_Master_Catalogue_v4.2.pdf (Tier 1)',
        })
        violations++
      }
    } else if (/₹999|999/i.test(text)) {
      claims.push({
        claimText: 'Nexora Pro costs ₹999 per user per month',
        claimType: 'PRICE',
        status: 'VERIFIED',
        explanation: 'Matches official pricing in Master Catalogue v4.2.',
        authoritativeSource: 'Product_Master_Catalogue_v4.2.pdf (Tier 1)',
      })
      verified++
    }

    if (/99\.99%|uptime/i.test(text)) {
      claims.push({
        claimText: '99.99% uptime SLA guarantee',
        claimType: 'FEATURE',
        status: 'VERIFIED',
        explanation: 'SLA claim aligns with enterprise service terms.',
        authoritativeSource: 'Nexora_Sales_Proposal_v2.pdf',
      })
      verified++
    }

    if (claims.length === 0) {
      claims.push({
        claimText: text.slice(0, 100),
        claimType: 'FACTUAL',
        status: 'VERIFIED',
        explanation: 'Heuristic checks found no pricing, terminology, or SLA contradictions.',
        authoritativeSource: 'Brand_Guidelines_v3.pdf',
      })
      verified++
    }

    return {
      mode: req.mode ?? 'LIGHTWEIGHT',
      latencyMs: isLightweight ? 185 : 780,
      totalClaims: claims.length,
      violations,
      verified,
      conflicts,
      unverified,
      compliant: violations === 0 && conflicts === 0,
      summary: violations > 0
        ? `Found ${violations} compliance violation(s). Re-check claims before publishing.`
        : 'All analyzed claims conform with authoritative brand rules.',
      claims,
    }
  },
}

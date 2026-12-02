/**
 * PDF report service — renders the OCTAVE Allegro audit report from
 * the workspace data using jsPDF. Section inclusion is controlled by a flag set.
 */
import { jsPDF } from 'jspdf';
import type { WorkspaceData } from '@/core/types';
import { getRiskLevel } from '@/data/risk-levels';
import { getFramework } from '@/data/frameworks';
import { getComplianceStats } from './engines/compliance-engine';

export type ReportSection =
  | 'summary'
  | 'scope'
  | 'methodology'
  | 'risk'
  | 'compliance'
  | 'findings'
  | 'recommendations'
  | 'evidence';

export interface ReportInput {
  data: Pick<
    WorkspaceData,
    'organization' | 'assets' | 'risks' | 'auditChecklist' | 'findings' | 'evidence'
  >;
  sections: Set<ReportSection>;
  executiveSummary: string;
}

export function createReport(input: ReportInput): jsPDF {
  const { data, sections, executiveSummary } = input;
  const { organization: org, assets, risks, auditChecklist: checklist, findings } = data;
  const stats = getComplianceStats(checklist);
  const doc = new jsPDF();
  const left = 17;
  const right = 193;
  const width = right - left;
  const bottom = 272;
  let y = 24;

  doc.setProperties({ title: 'Security Audit Report', subject: 'OCTAVE Allegro' });

  const has = (section: ReportSection) => sections.has(section);
  const ensureSpace = (height: number) => {
    if (y + height <= bottom) return;
    doc.addPage();
    y = 24;
  };
  const heading = (label: string) => {
    ensureSpace(21);
    doc.setFillColor('#e9f2ec');
    doc.roundedRect(left, y, width, 10, 2, 2, 'F');
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor('#205c46');
    doc.text(label, left + 4, y + 6.6);
    y += 15;
  };
  const text = (value: string, bold = false) => {
    doc.setFontSize(10);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setTextColor('#25372e');
    for (const line of doc.splitTextToSize(value, width - 8)) {
      ensureSpace(5);
      doc.text(line, left + 4, y);
      y += 5;
    }
    y += 2;
  };
  const sectionGap = () => {
    y += 5;
  };

  doc.setFillColor('#205c46');
  doc.roundedRect(left, y, width, 37, 3, 3, 'F');
  doc.setTextColor('#ffffff');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(23);
  doc.text('Security Audit Report', left + 7, y + 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('OCTAVE Allegro', left + 7, y + 26);
  doc.text(new Date().toLocaleDateString(), right - 7, y + 26, { align: 'right' });
  y += 46;
  text(org.name || 'Organization', true);
  sectionGap();

  if (has('summary')) {
    heading('1. Executive Summary');
    text(
      executiveSummary ||
        `This OCTAVE Allegro audit of ${org.name || 'the organization'} identified ${risks.length} risks across ${assets.length} assets. Overall compliance is ${stats.pct}%, with an audit opinion of "${stats.opinion}".`,
    );
    sectionGap();
  }
  if (has('scope')) {
    heading('2. Scope & Assets');
    text(
      `Organization: ${org.name || 'N/A'} | Sector: ${org.sector || 'N/A'} | System: ${org.system || 'N/A'} | Employees: ${org.employees || 'N/A'}`,
    );
    text(
      `This audit covers ${assets.length} information assets and ${checklist.length} security controls.`,
    );
    for (const a of assets) {
      text(
        `- ${a.name} — Owner: ${a.owner} | Type: ${a.type} | CIA: ${a.confidentiality}/${a.integrity}/${a.availability}`,
      );
    }
    sectionGap();
  }
  if (has('methodology')) {
    heading('3. OCTAVE Allegro Methodology');
    text(
      'This audit follows the 8-step OCTAVE Allegro method: (1) Establish Risk Measurement Criteria, (2) Develop Asset Profile, (3) Identify Containers, (4) Identify Areas of Concern, (5) Identify Threat Scenarios, (6) Identify Risks, (7) Analyze Risks, (8) Select Mitigation Approach.',
    );
    sectionGap();
  }
  if (has('risk')) {
    heading('4. Detailed Risk Profile');
    const count = (label: string) =>
      risks.filter((r) => getRiskLevel(r.score).label === label).length;
    text(
      `Total: ${risks.length} | Critical: ${count('Critical')} | High: ${count('High')} | Medium: ${count('Medium')} | Low: ${count('Low')}`,
    );
    for (const r of [...risks].sort((a, b) => b.score - a.score)) {
      text(
        `- [${getRiskLevel(r.score).label}] ${r.threat} on ${r.asset} — score ${r.score}/25 (${getFramework(r.category).iso})`,
      );
    }
    sectionGap();
  }
  if (has('compliance')) {
    heading('5. Compliance & Controls');
    text(`Overall compliance: ${stats.pct}% — ${stats.label}`);
    text(
      `Compliant: ${stats.compliant} | Partial: ${stats.partial} | Non-Compliant: ${stats.nonComp} | Pending: ${stats.pending} | N/A: ${stats.na} | Total: ${checklist.length}`,
    );
    sectionGap();
  }
  if (has('findings')) {
    heading('6. Audit Findings');
    findings.forEach((f, i) => {
      ensureSpace(21);
      text(`Finding ${i + 1}: ${f.issue}`, true);
      text(`  Risk: ${f.risk}`);
      text(`  Recommendation: ${f.recommendation}`);
    });
    if (findings.length === 0) text('No findings generated.');
    sectionGap();
  }
  if (has('recommendations')) {
    heading('7. Recommendations');
    [
      'Prioritise remediation of Critical and High risks per the Step 8 mitigation approach.',
      'Remediate non-compliant and partially compliant controls to improve posture.',
      'Ensure every critical asset has verified evidence linked for future re-audits.',
      'Review the risk register quarterly to adapt to emerging threats.',
    ].forEach((r, i) => text(`${i + 1}. ${r}`));
    sectionGap();
  }
  if (has('evidence')) {
    heading('8. Evidence Register');
    for (const e of data.evidence) text(`- ${e.name} (${e.type || 'file'})`);
    if (data.evidence.length === 0) text('No evidence collected.');
    sectionGap();
  }

  ensureSpace(35);
  heading('Final Audit Opinion');
  text(stats.opinion, true);
  text(`Based on ${stats.pct}% compliance and ${findings.length} findings.`);

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor('#4c6357');
    if (page > 1) {
      doc.text('Security Audit Report', left, 15);
    }
    doc.setDrawColor('#cadbd1');
    doc.line(left, 280, right, 280);
    doc.text('SRMAudit 2026  |  OCTAVE Allegro', left, 286);
    doc.text(`${page} / ${pages}`, right, 286, { align: 'right' });
  }

  return doc;
}

export function generateReport(input: ReportInput): void {
  const doc = createReport(input);
  const { organization: org } = input.data;
  doc.save(
    `SRMAudit_Report_${(org.name || 'Report').replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`,
  );
}

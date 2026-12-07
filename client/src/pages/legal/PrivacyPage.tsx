import LegalPage, { type LegalSection } from "./LegalPage";

const sections: LegalSection[] = [
  {
    id: "collect",
    title: "What we collect",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li><strong>Account details:</strong> your name, email address and a securely hashed password.</li>
        <li><strong>Requests and loans:</strong> which devices you request, the dates, the decision and any reason given.</li>
        <li><strong>Justification you write:</strong> a short explanation of your need. This may reveal health information, so it is optional and stored encrypted.</li>
        <li><strong>Consent records:</strong> which terms, notices and health-data consents you accepted, and when.</li>
        <li><strong>Security logs:</strong> sign-in events and an audit trail of platform actions, without your health information.</li>
      </ul>
    ),
  },
  {
    id: "use",
    title: "How we use it",
    body: (
      <p>
        We use your information to run your account, let organisations review
        and decide your requests, manage loans and returns, send reminders about
        due dates, keep the platform secure, and meet legal obligations. We do
        not sell your personal information and we do not use it for advertising.
      </p>
    ),
  },
  {
    id: "health",
    title: "Health information and consent",
    body: (
      <p>
        If you include health-related details in a request, we process them only
        with your consent. You can withdraw consent at any time from your
        profile. Withdrawing consent stops further use of that information;
        requests that need it may no longer be possible. Organisations see only
        what is needed to decide your request.
      </p>
    ),
  },
  {
    id: "sharing",
    title: "Who sees your information",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>The organisation that owns a device you request can see your name and request details so it can decide and arrange the loan.</li>
        <li>Platform administrators can see accounts and audit records to keep the service safe and verify organisations.</li>
        <li>Our infrastructure providers process data on our behalf under their own security commitments.</li>
        <li>We disclose information if the law requires it.</li>
      </ul>
    ),
  },
  {
    id: "security",
    title: "How we protect it",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>Passwords are hashed with Argon2 and are never stored in readable form.</li>
        <li>Sensitive request text is encrypted before it is stored.</li>
        <li>Database row-level security keeps each organisation&apos;s data separate.</li>
        <li>Audit logs are append-only and hash-chained, so changes can be detected.</li>
        <li>Sign-in sessions use short-lived tokens.</li>
      </ul>
    ),
  },
  {
    id: "retention",
    title: "How long we keep it",
    body: (
      <p>
        We keep account and loan records while your account is active and for a
        limited period afterwards so that organisations can resolve disputes and
        meet record-keeping duties. Audit entries are kept longer because they
        contain no health information and protect everyone&apos;s accountability.
        When you delete your account, personal details are erased or anonymised
        as described in the platform&apos;s erasure process.
      </p>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <p>
        Depending on where you live, you may have the right to access your
        information, correct it, object to or restrict its use, withdraw
        consent, request erasure, and complain to your data-protection regulator
        (for example, the Office of the Data Protection Commissioner in Kenya).
        You can update your profile and consents in the app, and you can ask the
        platform administrators to help with any other request.
      </p>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        AccessLoop is not directed at children. A parent or guardian should
        create the account for a child who needs a device and give consent for
        health information on the child&apos;s behalf.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this notice",
    body: (
      <p>
        If we change this notice we will update the version number above, and
        we will ask for your acknowledgement again where the law requires it.
        This notice is a general description of how the platform handles data;
        please have it reviewed against the data-protection laws of the
        countries where your organisation operates.
      </p>
    ),
  },
];

function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Notice"
      intro="What personal and health information AccessLoop handles, why, and how it is protected."
      version={import.meta.env.VITE_PRIVACY_POLICY_VERSION as string | undefined}
      sections={sections}
      otherLink={{ to: "/terms", label: "Read the Terms of Service" }}
    />
  );
}

export default PrivacyPage;

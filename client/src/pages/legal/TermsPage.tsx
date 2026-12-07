import LegalPage, { type LegalSection } from "./LegalPage";

const sections: LegalSection[] = [
  {
    id: "service",
    title: "What AccessLoop is",
    body: (
      <p>
        AccessLoop is a network that helps verified hospitals, rehabilitation
        centres and non-profit organisations lend assistive devices, such as
        wheelchairs, walking aids and hearing aids, to people who need them.
        AccessLoop provides the platform; the lending organisation owns the
        device and makes the decision to lend it.
      </p>
    ),
  },
  {
    id: "accounts",
    title: "Accounts and eligibility",
    body: (
      <>
        <p>
          You must provide accurate information when you register, keep your
          password confidential, and tell us if you think your account has been
          used without your permission. You are responsible for activity under
          your account.
        </p>
        <p>
          If you are under 18, a parent or legal guardian must register and act
          on your behalf.
        </p>
      </>
    ),
  },
  {
    id: "borrowers",
    title: "Borrowing a device",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>A request is not a guarantee. The organisation approves or rejects each request and may give a reason.</li>
        <li>Devices are lent for the period shown on your loan. Please return the device on time and in the condition you received it, allowing for normal wear.</li>
        <li>Tell the organisation promptly if a device is damaged, unsafe or lost.</li>
        <li>You may not sell, sublet or give the device to someone else.</li>
        <li>An organisation may restrict future requests if a device is repeatedly returned late or damaged.</li>
      </ul>
    ),
  },
  {
    id: "organisations",
    title: "Organisations",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>An organisation must be verified by a platform administrator before it can list devices.</li>
        <li>Organisations are responsible for the accuracy of device descriptions and condition grades, and for inspecting and cleaning each device before and after every loan.</li>
        <li>Only list devices that are safe to use. Devices graded unsafe must not be offered.</li>
        <li>Organisation administrators are responsible for the staff they add and the decisions those staff make.</li>
      </ul>
    ),
  },
  {
    id: "medical",
    title: "No medical advice",
    body: (
      <p>
        AccessLoop is a lending platform, not a medical service. Information on
        the platform, including device descriptions and condition grades, is not
        medical advice. Please speak to a qualified health professional about
        which device suits your needs and how to use it safely.
      </p>
    ),
  },
  {
    id: "conduct",
    title: "Acceptable use",
    body: (
      <p>
        Do not misuse the platform: no false requests, no attempts to access
        other people&apos;s accounts or data, no interfering with the service or
        its security, and no uploading unlawful or harmful content. We may
        suspend accounts that break these terms.
      </p>
    ),
  },
  {
    id: "records",
    title: "Records and audit trail",
    body: (
      <p>
        Important actions, such as requests, approvals, handovers and returns,
        are written to a tamper-evident audit log so that decisions can be
        reviewed. Audit entries are operational and do not contain your health
        information. See the Privacy Notice for details.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Responsibility and liability",
    body: (
      <p>
        Devices are lent by independent organisations. To the fullest extent
        permitted by law, AccessLoop is not liable for loss or injury arising
        from the condition or use of a device, or for decisions made by
        organisations. Nothing in these terms limits liability that cannot be
        limited by law.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes and ending your account",
    body: (
      <>
        <p>
          We may update these terms. When we do, we will change the version
          number above and ask you to accept the new version where the law
          requires it. You can stop using AccessLoop and request deletion of
          your account at any time, subject to any loans you still need to
          return.
        </p>
        <p>
          This document is a general statement of how the platform works. Please
          have it reviewed against the laws that apply where your organisation
          operates before relying on it.
        </p>
      </>
    ),
  },
];

function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro="The rules for using AccessLoop, whether you are borrowing a device or lending one."
      version={import.meta.env.VITE_TERMS_POLICY_VERSION as string | undefined}
      sections={sections}
      otherLink={{ to: "/privacy", label: "Read the Privacy Notice" }}
    />
  );
}

export default TermsPage;

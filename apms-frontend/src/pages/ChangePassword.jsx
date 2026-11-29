import ChangePasswordForm from "../components/ChangePasswordForm";
import { Card, PageHeader } from "../components/ui";

// Older link kept working; the same form is in Profile → Change password.
export default function ChangePassword() {
  return (
    <>
      <PageHeader title="Change Password" showYear={false}
        subtitle="Choose a strong password. You can also do this from Profile in the account menu." />
      <Card style={{ maxWidth: "32rem" }}>
        <ChangePasswordForm />
      </Card>
    </>
  );
}

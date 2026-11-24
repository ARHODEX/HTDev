import { requireAdminPage } from "../../../../components/admin/require-owner";
import Content from "./content";

export default async function Page() {
  await requireAdminPage("/admin/seo/google");
  return <Content />;
}

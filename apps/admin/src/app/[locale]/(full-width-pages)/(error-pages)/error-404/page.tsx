import Error404 from "@/components/main/pages/error-404";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "صفحه یافت نشد | DXCode",
  description: "مسیر درخواستی در پنل مدیریت DXCode یافت نشد.",
};

export default function Error404Page() {
  return <Error404 />;
}

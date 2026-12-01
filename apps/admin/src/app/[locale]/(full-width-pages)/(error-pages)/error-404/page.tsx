import Error404 from "@/components/main/pages/error-404";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "404 | DXCode Admin",
};

export default function Error404Page() {
  return <Error404 />;
}

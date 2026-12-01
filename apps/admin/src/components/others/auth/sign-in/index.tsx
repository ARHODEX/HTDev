"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { Link } from "@/i18n/navigation";
import { ChevronLeftIcon } from "@/icons";
import { cn } from "@/utils";
import SignInFormFields from "./form";
import SignInHeader from "./header";

export default function SignIn() {
  const locale = useLocale();

  return (
    <div className={cn("flex w-full flex-1 flex-col lg:w-1/2")}>
      <div className="mx-auto mb-5 w-full max-w-md sm:pt-10">
        <Link
          href="/"
          className="inline-flex items-center text-sm text-gray-500 transition-colors hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
        >
          <ChevronLeftIcon className="rtl:rotate-180" />
          {copy(locale, "m19069759c2d1")}</Link>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <SignInHeader
          title={copy(locale, "mc9078ab8c0f5")}
          description={copy(locale, "m2ae125cb545d")}
        />
        <SignInFormFields />
      </div>
    </div>
  );
}
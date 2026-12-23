"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { t } from "@/i18n";
import { leaveTo } from "@/lib/leave-to";
import { publicStore } from "../draft-store";
import { WheelWorkspace, type SaveActionProps } from "./wheel-workspace";

const SIGN_UP = "/registro?rueda=1";

export function PublicEditor() {
  return <WheelWorkspace store={publicStore} SaveAction={SaveInAccount} />;
}

function SaveInAccount({ scored }: SaveActionProps) {
  if (scored === 0) return null;
  return (
    <Link
      href={SIGN_UP}
      prefetch={false}
      onNavigate={(event) => {
        event.preventDefault();
        leaveTo(SIGN_UP);
      }}
      className={buttonClass()}
    >
      {t.actions.save}
    </Link>
  );
}

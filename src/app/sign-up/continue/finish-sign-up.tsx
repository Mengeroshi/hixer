"use client";

import { useEffect } from "react";

import { finishSignUp } from "~/server/auth/actions";

export function FinishSignUp() {
  useEffect(() => {
    void finishSignUp();
  }, []);

  return null;
}

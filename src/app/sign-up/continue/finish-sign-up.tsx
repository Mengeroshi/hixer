"use client";

import { useEffect } from "react";

import { finishSignUp, resumeAfterSignIn } from "~/server/auth/actions";

export function FinishSignUp() {
  useEffect(() => {
    void finishSignUp();
  }, []);

  return null;
}

export function ResumeSignIn() {
  useEffect(() => {
    void resumeAfterSignIn();
  }, []);

  return null;
}

"use client";

import { cn } from "@/lib/utils";
import { OTPInput, OTPInputContext } from "input-otp";
import { MinusIcon } from "lucide-react";
import * as React from "react";

function InputOTP({
  className,
  containerClassName,
  ...props
}: React.ComponentProps<typeof OTPInput> & {
  containerClassName?: string;
}) {
  return (
    <OTPInput
      data-slot="input-otp"
      containerClassName={cn("flex items-center gap-2 has-disabled:opacity-50", containerClassName)}
      className={cn("we:disabled:cursor-not-allowed", className)}
      {...props}
    />
  );
}

function InputOTPGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-otp-group"
      className={cn("we:flex we:items-center", className)}
      {...props}
    />
  );
}

function InputOTPSlot({
  index,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  index: number;
}) {
  const inputOTPContext = React.useContext(OTPInputContext);
  const { char, hasFakeCaret, isActive } = inputOTPContext?.slots[index] ?? {};

  return (
    <div
      data-slot="input-otp-slot"
      data-active={isActive}
      className={cn(
        "we:relative we:flex we:h-9 we:w-9 we:items-center we:justify-center we:border-y we:border-r we:border-input we:text-sm we:shadow-xs we:transition-all we:outline-none we:first:rounded-l-md we:first:border-l we:last:rounded-r-md we:aria-invalid:border-destructive we:data-[active=true]:z-10 we:data-[active=true]:border-ring we:data-[active=true]:ring-[3px] we:data-[active=true]:ring-ring/50 we:data-[active=true]:aria-invalid:border-destructive we:data-[active=true]:aria-invalid:ring-destructive/20 we:dark:bg-input/30 we:dark:data-[active=true]:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    >
      {char}
      {hasFakeCaret && (
        <div className="we:pointer-events-none we:absolute we:inset-0 we:flex we:items-center we:justify-center">
          <div className="we:h-4 we:w-px we:animate-caret-blink we:bg-foreground we:duration-1000" />
        </div>
      )}
    </div>
  );
}

function InputOTPSeparator({ ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="input-otp-separator" role="separator" {...props}>
      <MinusIcon />
    </div>
  );
}

export { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator };

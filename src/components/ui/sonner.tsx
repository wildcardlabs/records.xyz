import { Toaster as Sonner, type ToasterProps } from "sonner"

/** Toasts: white pills that float above the tab bar. */
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      position="top-center"
      offset={{ top: 14 }}
      mobileOffset={{ top: 12, left: 12, right: 12 }}
      style={{ fontFamily: "var(--font-round)" } as React.CSSProperties}
      toastOptions={{
        classNames: {
          toast: "!rounded-[22px] !border-0 !bg-white !px-4 !py-3 !text-[15px] !font-semibold !text-ink !shadow-[0_4px_0_rgba(42,37,80,.06),0_14px_34px_rgba(42,37,80,.16)]",
          description: "!text-[13px] !font-medium !text-soft",
          error: "!bg-err-bg",
          success: "!bg-ok-bg",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }

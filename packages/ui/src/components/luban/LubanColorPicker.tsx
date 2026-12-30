import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { Popover as PopoverPrimitive } from "radix-ui";
import { type ReactNode, useId, useRef, useState } from "react";
import { HexColorPicker } from "react-colorful";
import { LubanIcon } from "../../icons/luban";
import { LubanButton } from "./LubanButton";
import { LubanInput } from "./LubanInput";
import { useLubanPortalContext } from "./LubanPortalContext";

export interface LubanColorPickerProps {
  label: string;
  value: string;
  onValueChange: (color: string) => void;
  disabled?: boolean;
  align?: "start" | "end";
  children?: ReactNode;
}

/** 基于 nightspite/shadcn-color-picker（MIT，见 LICENSE-shadcn-color-picker.txt）适配实例浮层和 RGB 输入。 */
export function LubanColorPicker({
  label,
  value,
  onValueChange,
  disabled,
  align = "end",
  children,
}: LubanColorPickerProps) {
  const { container, theme } = useLubanPortalContext();
  const [open, setOpen] = useState(false);
  const titleId = useId();

  const trigger = useRef<HTMLButtonElement>(null);
  const [initial, setInitial] = useState("#000000");

  function changeOpen(next: boolean) {
    if (next) {
      const normalized = normalizeHex(value);
      if (normalized) {
        setInitial(normalized);
      } else {
        // 从实例内读取解析后的颜色，兼容 CSS 变量和取色桶图标入口。
        const sample = trigger.current?.querySelector("[data-color-sample]");
        const rgb =
          sample &&
          getComputedStyle(sample).backgroundColor.match(
            /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/
          );
        const alpha = rgb?.[4];
        setInitial(rgb && alpha !== "0" ? rgbToHex(rgb.slice(1, 4)) : "#000000");
      }
    }
    setOpen(next);
  }

  return (
    <Popover open={open && !disabled} onOpenChange={changeOpen}>
      <PopoverTrigger
        type="button"
        aria-label={label}
        ref={trigger}
        disabled={disabled}
        className="le-focus-ring le:inline-flex le:size-7 le:shrink-0 le:cursor-pointer le:items-center le:justify-center le:rounded-luban-6 le:border-0 le:bg-transparent le:p-0 le:hover:bg-luban-hover le:disabled:cursor-default"
      >
        <span
          data-color-sample=""
          hidden={children != null}
          className="le:size-3 le:rounded-full"
          style={{ backgroundColor: value }}
        />
        {children}
      </PopoverTrigger>
      <PopoverPrimitive.Portal container={container ?? undefined}>
        <PopoverPrimitive.Content
          data-slot="luban-color-picker"
          data-theme={theme}
          aria-labelledby={titleId}
          align={align}
          sideOffset={4}
          collisionPadding={8}
          collisionBoundary={container ?? undefined}
          hideWhenDetached
          className="le-root le:pointer-events-auto le:z-50 le-scroll le:flex le:w-[258px] le:max-w-[var(--radix-popover-content-available-width)] le:max-h-[var(--radix-popover-content-available-height)] le:flex-col le:gap-2.5 le:overflow-y-auto le:rounded-luban-8 le:border le:border-solid le:border-luban-divider le:bg-luban-content le:p-3 le:shadow-luban-popup le:outline-none"
        >
          <ColorPanel
            titleId={titleId}
            initial={initial}
            value={value}
            onValueChange={(color) => {
              onValueChange(color);
              setOpen(false);
            }}
          />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </Popover>
  );
}

function normalizeHex(text: string) {
  const digits = text.trim().replace(/^#/, "");
  if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(digits)) return null;
  return `#${(digits.length === 3 ? digits.replace(/./g, "$&$&") : digits).toUpperCase()}`;
}

function rgbToHex(channels: string[]) {
  return `#${channels
    .map((channel) => Number(channel).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

function channelsOf(hex: string) {
  return [1, 3, 5].map((start) => String(Number.parseInt(hex.slice(start, start + 2), 16)));
}

function validChannel(value: string) {
  return /^\d{1,3}$/.test(value) && Number(value) <= 255;
}

type PanelProps = Pick<LubanColorPickerProps, "value" | "onValueChange"> & {
  titleId: string;
  initial: string;
};

function ColorPanel({ titleId, initial, value, onValueChange }: PanelProps) {
  // 输入未完成时保留上一个有效颜色，避免拖动指针跳到黑色。
  const [color, setColor] = useState(initial);
  const [hex, setHex] = useState(initial);
  const [rgb, setRgb] = useState(() => channelsOf(initial));
  const invalidHex = !normalizeHex(hex);
  const invalidRgb = !rgb.every(validChannel);
  const invalid = invalidHex || invalidRgb;

  function changeHex(text: string) {
    setHex(text);
    const next = normalizeHex(text);
    if (next) {
      setColor(next);
      setRgb(channelsOf(next));
    }
  }

  function changeChannel(index: number, text: string) {
    const next = rgb.map((channel, i) => (i === index ? text : channel));
    setRgb(next);
    if (next.every(validChannel)) {
      const selected = rgbToHex(next);
      setHex(selected);
      setColor(selected);
    }
  }

  function confirm() {
    if (!invalid) onValueChange(color === initial ? value : color);
  }

  return (
    <>
      <div className="le:flex le:h-6 le:items-center le:justify-between">
        <span id={titleId} className="le-text-current le:text-luban-primary">
          选择颜色
        </span>
        <PopoverPrimitive.Close asChild>
          <LubanButton
            variant="ghost"
            size="icon-sm"
            aria-label="关闭选择颜色"
            className="le:size-6! le:text-luban-secondary! le:hover:text-luban-primary!"
          >
            <LubanIcon name="win-close" size={14} />
          </LubanButton>
        </PopoverPrimitive.Close>
      </div>
      <div className="le:flex le:flex-col le:gap-2.5">
        <HexColorPicker color={color} onChange={(next) => changeHex(next.toUpperCase())} />
        <div
          className="le:flex le:flex-col le:gap-2"
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              confirm();
            }
          }}
        >
          <div className="le:flex le:items-center le:gap-2">
            <span
              aria-hidden="true"
              data-slot="color-preview"
              className="le:size-7 le:shrink-0 le:rounded-luban-6 le:border le:border-solid le:border-luban-divider"
              style={{ backgroundColor: color }}
            />
            <LubanInput
              aria-label="HEX 色值"
              autoComplete="off"
              spellCheck={false}
              value={hex}
              wrapperClassName="le:h-7! le:min-w-0 le:flex-1 le:rounded-luban-6! le:px-2!"
              invalid={invalidHex}
              leadingIcon={<span className="le-text-body">HEX</span>}
              onChange={(event) => changeHex(event.target.value)}
            />
          </div>
          <div className="le:flex le:gap-2">
            {["R", "G", "B"].map((label, index) => (
              <LubanInput
                key={label}
                aria-label={label}
                inputMode="numeric"
                wrapperClassName="le:h-7! le:min-w-0 le:flex-1 le:rounded-luban-6! le:px-2!"
                invalid={!validChannel(rgb[index] ?? "")}
                value={rgb[index]}
                leadingIcon={<span className="le-text-body">{label}</span>}
                onChange={(event) => changeChannel(index, event.target.value)}
              />
            ))}
          </div>
          {invalid && (
            <span role="alert" className="le-text-body le:text-luban-danger">
              {invalidHex ? "请输入 3 位或 6 位十六进制色值" : "RGB 各项须为 0 至 255 的整数"}
            </span>
          )}
        </div>
      </div>
      <div className="le:flex le:items-center le:justify-end le:gap-2">
        <PopoverPrimitive.Close asChild>
          <LubanButton size="sm" variant="outline" className="le:w-14">
            取消
          </LubanButton>
        </PopoverPrimitive.Close>
        <LubanButton
          size="sm"
          variant="primary"
          className="le:w-14 le:font-normal!"
          disabled={invalid}
          onClick={confirm}
        >
          确定
        </LubanButton>
      </div>
    </>
  );
}

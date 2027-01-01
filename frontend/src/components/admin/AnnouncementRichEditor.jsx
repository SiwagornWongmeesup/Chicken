"use client";

import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Image from "@tiptap/extension-image";
import {
  AlignCenter as AlignCenterIcon,
  AlignLeft as AlignLeftIcon,
  AlignRight as AlignRightIcon,
  Bold as BoldIcon,
  Eraser as ClearColorIcon,
  ImagePlus as ImagePlusIcon,
  Italic as ItalicIcon,
  List as BulletListIcon,
  ListOrdered as OrderedListIcon,
  Loader2 as LoadingSpinnerIcon,
  Redo2 as RedoIcon,
  Underline as UnderlineIcon,
  Undo2 as UndoIcon,
} from "lucide-react";
import {
  hasAnnouncementContent,
  normalizeAnnouncementHtmlForSave,
  resolveAnnouncementHtmlAssets,
  uploadAdminAlertImage,
} from "@/services/adminAlertService";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const COLOR_SWATCHES = [
  { label: "ดำเข้ม", value: "#1c1917" },
  { label: "แดงร้าน", value: "#c61b26" },
  { label: "ส้มทอง", value: "#d97706" },
  { label: "เขียว", value: "#059669" },
  { label: "น้ำเงิน", value: "#2563eb" },
  { label: "เทา", value: "#57534e" },
];

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
    reader.readAsDataURL(file);
  });
}

function ToolbarButton({
  active = false,
  disabled = false,
  title,
  onClick,
  children,
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg px-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/40 disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? "bg-brand-red text-white shadow-xs"
          : "text-stone-700 hover:bg-brand-blush/70 hover:text-brand-red"
      }`}
    >
      {children}
    </button>
  );
}

export default function AnnouncementRichEditor({
  value = "",
  onChange,
  onError,
}) {
  const fileInputRef = useRef(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        link: false,
        underline: false,
      }),
      Underline,
      TextStyle,
      Color,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Image.configure({
        inline: false,
        allowBase64: false,
      }),
    ],
    content: resolveAnnouncementHtmlAssets(value || ""),
    editorProps: {
      attributes: {
        class:
          "min-h-[180px] px-4 py-3 text-sm leading-relaxed text-stone-800 outline-none space-y-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-stone-900 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-stone-900 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5 [&_blockquote]:border-l-4 [&_blockquote]:border-brand-red/40 [&_blockquote]:pl-3 [&_blockquote]:italic [&_img]:mx-auto [&_img]:my-3 [&_img]:max-h-64 [&_img]:w-auto [&_img]:max-w-full [&_img]:rounded-2xl [&_img]:border [&_img]:border-brand-sand [&_img]:bg-brand-cream/40 [&_img]:object-contain [&_.ProseMirror-selectednode]:ring-2 [&_.ProseMirror-selectednode]:ring-brand-red",
      },
    },
    onUpdate({ editor: currentEditor }) {
      const html = currentEditor.getHTML();
      const normalized = hasAnnouncementContent(html)
        ? normalizeAnnouncementHtmlForSave(html)
        : "";
      onChange?.(normalized);
    },
  });

  // Sync external changes (e.g. clicking Quick Templates, Reset, or initial API reload)
  useEffect(() => {
    if (!editor) return;
    const currentNormalized = hasAnnouncementContent(editor.getHTML())
      ? normalizeAnnouncementHtmlForSave(editor.getHTML())
      : "";
    const incomingNormalized = hasAnnouncementContent(value)
      ? normalizeAnnouncementHtmlForSave(value)
      : "";

    if (currentNormalized !== incomingNormalized) {
      editor.commands.setContent(resolveAnnouncementHtmlAssets(value || ""), {
        emitUpdate: false,
      });
    }
  }, [editor, value]);

  async function handleSelectImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !editor) return;

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      onError?.("รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WEBP เท่านั้น");
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      onError?.("ขนาดรูปภาพต้องไม่เกิน 5 MB");
      return;
    }

    setUploadingImage(true);
    onError?.("");

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const { resolvedUrl } = await uploadAdminAlertImage(dataUrl);
      editor
        .chain()
        .focus()
        .setImage({
          src: resolvedUrl,
          alt: "ภาพประกาศจากทางร้าน",
        })
        .run();
    } catch (err) {
      onError?.(err?.message || "อัปโหลดรูปภาพไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setUploadingImage(false);
    }
  }

  const activeColor = editor?.getAttributes("textStyle")?.color || "";
  const isEmpty = !hasAnnouncementContent(value);

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white transition focus-within:border-brand-red">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-brand-sand bg-brand-cream/60 px-2.5 py-2">
        {/* Heading / Normal */}
        <div className="flex items-center gap-0.5">
          <ToolbarButton
            title="ข้อความปกติ"
            active={Boolean(editor?.isActive("paragraph"))}
            disabled={!editor}
            onClick={() => editor?.chain().focus().setParagraph().run()}
          >
            ปกติ
          </ToolbarButton>
          <ToolbarButton
            title="หัวข้อใหญ่ (H2)"
            active={Boolean(editor?.isActive("heading", { level: 2 }))}
            disabled={!editor}
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 2 }).run()
            }
          >
            H2
          </ToolbarButton>
          <ToolbarButton
            title="หัวข้อรอง (H3)"
            active={Boolean(editor?.isActive("heading", { level: 3 }))}
            disabled={!editor}
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 3 }).run()
            }
          >
            H3
          </ToolbarButton>
        </div>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-stone-200" />

        {/* Text emphasis */}
        <div className="flex items-center gap-0.5">
          <ToolbarButton
            title="ตัวหนา"
            active={Boolean(editor?.isActive("bold"))}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <BoldIcon className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            title="ตัวเอียง"
            active={Boolean(editor?.isActive("italic"))}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <ItalicIcon className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            title="ขีดเส้นใต้"
            active={Boolean(editor?.isActive("underline"))}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon className="h-4 w-4" />
          </ToolbarButton>
        </div>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-stone-200" />

        {/* Alignment */}
        <div className="flex items-center gap-0.5">
          <ToolbarButton
            title="ชิดซ้าย"
            active={Boolean(editor?.isActive({ textAlign: "left" }))}
            disabled={!editor}
            onClick={() => editor?.chain().focus().setTextAlign("left").run()}
          >
            <AlignLeftIcon className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            title="จัดกึ่งกลาง"
            active={Boolean(editor?.isActive({ textAlign: "center" }))}
            disabled={!editor}
            onClick={() => editor?.chain().focus().setTextAlign("center").run()}
          >
            <AlignCenterIcon className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            title="ชิดขวา"
            active={Boolean(editor?.isActive({ textAlign: "right" }))}
            disabled={!editor}
            onClick={() => editor?.chain().focus().setTextAlign("right").run()}
          >
            <AlignRightIcon className="h-4 w-4" />
          </ToolbarButton>
        </div>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-stone-200" />

        {/* Lists */}
        <div className="flex items-center gap-0.5">
          <ToolbarButton
            title="รายการแบบจุด"
            active={Boolean(editor?.isActive("bulletList"))}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            <BulletListIcon className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            title="รายการแบบตัวเลข"
            active={Boolean(editor?.isActive("orderedList"))}
            disabled={!editor}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          >
            <OrderedListIcon className="h-4 w-4" />
          </ToolbarButton>
        </div>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-stone-200" />

        {/* Color palette */}
        <div
          className="flex items-center gap-1"
          role="group"
          aria-label="เลือกสีตัวอักษร"
        >
          {COLOR_SWATCHES.map((swatch) => {
            const isSelected =
              activeColor.toLowerCase() === swatch.value.toLowerCase();
            return (
              <button
                key={swatch.value}
                type="button"
                title={`สีตัวอักษร: ${swatch.label}`}
                aria-label={`สีตัวอักษร ${swatch.label}`}
                disabled={!editor}
                onClick={() =>
                  editor?.chain().focus().setColor(swatch.value).run()
                }
                className={`h-5 w-5 cursor-pointer rounded-full border transition hover:scale-110 disabled:opacity-40 ${
                  isSelected
                    ? "ring-2 ring-brand-red ring-offset-1 border-white"
                    : "border-stone-300"
                }`}
                style={{ backgroundColor: swatch.value }}
              />
            );
          })}
          <ToolbarButton
            title="ล้างสีตัวอักษร"
            disabled={!editor || !activeColor}
            onClick={() => editor?.chain().focus().unsetColor().run()}
          >
            <ClearColorIcon className="h-3.5 w-3.5" />
          </ToolbarButton>
        </div>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-stone-200" />

        {/* Image Upload */}
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleSelectImage}
          />
          <button
            type="button"
            disabled={!editor || uploadingImage}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-brand-sand bg-white px-2.5 text-xs font-semibold text-stone-700 transition hover:border-brand-red/40 hover:bg-brand-blush/60 hover:text-brand-red disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploadingImage ? (
              <LoadingSpinnerIcon className="h-3.5 w-3.5 animate-spin text-brand-red" />
            ) : (
              <ImagePlusIcon className="h-3.5 w-3.5 text-brand-red" />
            )}
            <span>{uploadingImage ? "กำลังอัปโหลด..." : "แทรกรูปภาพ"}</span>
          </button>
        </div>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-stone-200" />

        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5">
          <ToolbarButton
            title="ย้อนกลับ (Undo)"
            disabled={!editor || !editor.can().undo()}
            onClick={() => editor?.chain().focus().undo().run()}
          >
            <UndoIcon className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            title="ทำซ้ำ (Redo)"
            disabled={!editor || !editor.can().redo()}
            onClick={() => editor?.chain().focus().redo().run()}
          >
            <RedoIcon className="h-4 w-4" />
          </ToolbarButton>
        </div>
      </div>

      {/* Editor surface */}
      <div className="relative bg-white">
        {isEmpty && (
          <p className="pointer-events-none absolute top-3 left-4 text-sm text-stone-400">
            พิมพ์ข้อความแจ้งเตือนลูกค้า ปรับสี/ขนาดหัวข้อ หรือกด &ldquo;แทรกรูปภาพ&rdquo; เพื่อใส่โปสเตอร์โปรโมชัน...
          </p>
        )}
        <EditorContent editor={editor} />
      </div>

      {/* Helper bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-brand-sand/70 bg-brand-cream/30 px-3.5 py-1.5 text-[11px] text-stone-500">
        <span>รองรับรูป JPG / PNG / WEBP ขนาดไม่เกิน 5 MB (คลิกที่รูปแล้วกด Delete เพื่อลบรูป)</span>
      </div>
    </div>
  );
}

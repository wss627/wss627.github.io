"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { saveProject } from "./actions";
import { portfolioCategories } from "../data";

const slugify = (value) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const toProject = (form) => ({
  title: form.get("title"),
  slug: form.get("slug"),
  client: form.get("client"),
  categories: form.getAll("categories"),
  cover_path: form.get("cover_path"),
  gallery_paths: String(form.get("gallery_paths") || "")
    .split("\n")
    .filter(Boolean),
  video_paths: String(form.get("video_paths") || "")
    .split("\n")
    .filter(Boolean),
  video_urls: String(form.get("video_urls") || "")
    .split("\n")
    .map((url) => url.trim())
    .filter(Boolean),
  video_orientation: form.get("video_orientation"),
  media_ratio: form.get("media_ratio"),
  view_count: form.get("view_count"),
  description: form.get("description"),
  role: form.get("role"),
  result: form.get("result"),
  tools: String(form.get("tools") || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean),
  project_date: form.get("project_date"),
  published: form.get("published") === "on",
});

export default function ProjectForm({ initial = null }) {
  const [title, setTitle] = useState(initial?.title || "");
  const [slug, setSlug] = useState(initial?.slug || "");
  const [slugEdited, setSlugEdited] = useState(Boolean(initial?.slug));
  const [status, setStatus] = useState("idle"); // "idle" | "uploading" | "saving"
  const [isDirty, setIsDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [paths, setPaths] = useState({
    cover: initial?.cover_path || "",
    gallery: initial?.gallery_paths || [],
    videos: initial?.video_paths?.length ? initial.video_paths : initial?.video_path ? [initial.video_path] : [],
  });

  const busy = status !== "idle";

  useEffect(() => {
    if (!isDirty) return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  async function uploadFiles(files, kind) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      setMessage("Connect Supabase before uploading files.");
      return;
    }
    setStatus("uploading");
    setMessage("Uploading securely to your private portfolio storage…");
    try {
      const client = createBrowserClient(url, key);
      const uploaded = [];
      for (const file of Array.from(files || [])) {
        const max = kind === "video" ? 50 * 1024 * 1024 : 15 * 1024 * 1024;
        if (file.size > max) {
          throw new Error(`${file.name} is too large. Limit: ${kind === "video" ? "50\u00A0MB" : "15\u00A0MB"}.`);
        }
        const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
        const base = slug || slugify(title) || "untitled-project";
        const path = `${base}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
        const { error } = await client.storage
          .from("portfolio-media")
          .upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
        if (error) throw error;
        uploaded.push(path);
      }
      setPaths((current) =>
        kind === "cover"
          ? { ...current, cover: uploaded.at(-1) || current.cover }
          : kind === "video"
            ? { ...current, videos: [...current.videos, ...uploaded] }
            : { ...current, gallery: [...current.gallery, ...uploaded] }
      );
      setIsDirty(true);
      setMessage(`${uploaded.length} file${uploaded.length === 1 ? "" : "s"} uploaded.`);
    } catch (error) {
      setMessage(error.message || "Upload failed. Check file size and format, then try again.");
    } finally {
      setStatus("idle");
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    form.set("cover_path", paths.cover);
    form.set("gallery_paths", paths.gallery.join("\n"));
    form.set("video_paths", paths.videos.join("\n"));
    const draft = toProject(form);
    const errors = {};

    if (!String(draft.title || "").trim()) errors.title = "Enter a project title.";
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(draft.slug || "").trim())) {
      errors.slug = "Use lowercase letters, numbers, and hyphens only (e.g. cafe-humble).";
    }
    if (!String(draft.description || "").trim()) errors.description = "Add a short project description.";
    if (draft.view_count !== "" && draft.view_count != null) {
      const n = Number(draft.view_count);
      if (!Number.isSafeInteger(n) || n < 0) errors.view_count = "Enter a whole number 0 or greater.";
    }
    for (const rawUrl of draft.video_urls) {
      try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol !== "https:") throw new Error("https");
      } catch {
        errors.video_urls = "Each link must be a valid https:// URL on its own line.";
        break;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setMessage("Review the highlighted fields before saving.");
      const firstKey = Object.keys(errors)[0];
      const target = formElement.querySelector(`[name="${firstKey}"]`);
      if (target && typeof target.focus === "function") target.focus();
      return;
    }

    setFieldErrors({});
    setStatus("saving");
    setMessage("");
    try {
      await saveProject({ ...draft, id: initial?.id || "" });
      setIsDirty(false);
      setMessage("Saved. Published projects are now visible on your portfolio.");
      if (!initial) {
        formElement.reset();
        setTitle("");
        setSlug("");
        setSlugEdited(false);
        setPaths({ cover: "", gallery: [], videos: [] });
      }
    } catch (error) {
      setMessage(error.message || "Could not save this project. Review required fields and try again.");
      const firstInvalid = formElement.querySelector('[aria-invalid="true"], :invalid');
      if (firstInvalid && typeof firstInvalid.focus === "function") {
        firstInvalid.focus();
      }
    } finally {
      setStatus("idle");
    }
  }

  const selectedCategories = initial?.categories?.length
    ? initial.categories
    : initial?.category
      ? [initial.category]
      : [portfolioCategories[0].slug];
  const existingVideoUrls = initial?.video_urls?.length ? initial.video_urls : initial?.video_url ? [initial.video_url] : [];

  return (
    <form
      className="cms-form cms-project-form"
      onSubmit={handleSubmit}
      onInput={() => setIsDirty(true)}
    >
      <div className="cms-form-heading">
        <div>
          <p className="cms-kicker">{initial ? "EDIT PROJECT" : "NEW PROJECT"}</p>
          <h2>{initial ? "Update Project" : "Add a Project"}</h2>
        </div>
        {initial && <span className="cms-kicker">/{initial.slug}</span>}
      </div>
      <div className="cms-fields">
        <label>
          Project title
          <input
            name="title"
            required
            autoComplete="off"
            aria-invalid={fieldErrors.title ? "true" : undefined}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugEdited) setSlug(slugify(e.target.value));
              if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: undefined }));
            }}
            placeholder="e.g. Cafe Humble — Brand Identity…"
          />
          {fieldErrors.title && <span className="cms-field-error" role="alert">{fieldErrors.title}</span>}
        </label>
        <label>
          URL slug
          <input
            name="slug"
            required
            autoComplete="off"
            spellCheck={false}
            aria-invalid={fieldErrors.slug ? "true" : undefined}
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setSlugEdited(true);
              if (fieldErrors.slug) setFieldErrors((prev) => ({ ...prev, slug: undefined }));
            }}
            placeholder="e.g. cafe-humble…"
          />
          {fieldErrors.slug && <span className="cms-field-error" role="alert">{fieldErrors.slug}</span>}
        </label>
        <label>
          Brand / client (optional)
          <input
            name="client"
            autoComplete="off"
            defaultValue={initial?.client || ""}
            placeholder="e.g. Cafe Humble…"
          />
        </label>
        <label>
          Project date (optional)
          <input
            name="project_date"
            autoComplete="off"
            defaultValue={initial?.project_date || ""}
            placeholder="e.g. 2026…"
          />
        </label>
        <label>
          Views (optional)
          <input
            name="view_count"
            type="number"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={fieldErrors.view_count ? "true" : undefined}
            min="0"
            step="1"
            defaultValue={initial?.view_count ?? ""}
            placeholder="e.g. 16481…"
          />
          {fieldErrors.view_count && <span className="cms-field-error" role="alert">{fieldErrors.view_count}</span>}
          <small>Shown on the Brand Collaborations page. Add only a number you can verify.</small>
        </label>
        <label className="cms-span">
          Categories{" "}
          <small>Choose every discipline represented in this project. Use ⌘&nbsp;/&nbsp;Ctrl to select more than one.</small>
          <select name="categories" multiple required size="6" defaultValue={selectedCategories}>
            {portfolioCategories.map((item) => (
              <option value={item.slug} key={item.slug}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Role
          <input
            name="role"
            autoComplete="off"
            defaultValue={initial?.role || ""}
            placeholder="e.g. Brand Designer, Video Editor…"
          />
        </label>
        <label>
          Thumbnail ratio
          <select name="media_ratio" defaultValue={initial?.media_ratio || "landscape"}>
            <option value="landscape">Landscape</option>
            <option value="portrait">Portrait / 9:16</option>
            <option value="square">Square</option>
          </select>
        </label>
        <label className="cms-span">
          Description
          <textarea
            name="description"
            aria-invalid={fieldErrors.description ? "true" : undefined}
            defaultValue={initial?.description || ""}
            rows="4"
            required
            placeholder="Describe the project scope, approach, and your contribution…"
          />
          {fieldErrors.description && <span className="cms-field-error" role="alert">{fieldErrors.description}</span>}
        </label>
        <label className="cms-span">
          Outcome or result (optional)
          <input
            name="result"
            autoComplete="off"
            defaultValue={initial?.result || ""}
            placeholder="e.g. +40% page views after launch…"
          />
        </label>
        <label className="cms-span">
          Tools used
          <input
            name="tools"
            autoComplete="off"
            defaultValue={initial?.tools?.join(", ") || ""}
            placeholder="e.g. Photoshop, Illustrator, Premiere Pro…"
          />
        </label>
        <label>
          Cover image
          <input type="file" accept="image/*" onChange={(e) => uploadFiles(e.target.files, "cover")} />
          <small>{paths.cover || "Choose a thumbnail; stored in private Supabase media (up to 15\u00A0MB)."}</small>
        </label>
        <label>
          Gallery images
          <input type="file" accept="image/*" multiple onChange={(e) => uploadFiles(e.target.files, "gallery")} />
          <small>{paths.gallery.length} image(s) added.</small>
        </label>
        <label className="cms-span">
          Video files
          <input type="file" accept="video/*" multiple onChange={(e) => uploadFiles(e.target.files, "video")} />
          <small>{paths.videos.length} video(s) added. Up to 50{"\u00A0"}MB each; vertical and horizontal formats supported.</small>
        </label>
        <label>
          Video orientation
          <select name="video_orientation" defaultValue={initial?.video_orientation || "horizontal"}>
            <option value="horizontal">Horizontal</option>
            <option value="vertical">Vertical (9:16 / Reels / TikTok)</option>
          </select>
        </label>
        <label className="cms-span">
          Video and platform links
          <textarea
            name="video_urls"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={fieldErrors.video_urls ? "true" : undefined}
            defaultValue={existingVideoUrls.join("\n")}
            rows="3"
            placeholder="https://www.youtube.com/watch?v=…"
          />
          {fieldErrors.video_urls && <span className="cms-field-error" role="alert">{fieldErrors.video_urls}</span>}
          <small>Paste one https:// link per line. YouTube and Vimeo links are embedded; other platforms appear as outbound links.</small>
        </label>
      </div>
      <label className="cms-publish">
        <input name="published" type="checkbox" defaultChecked={Boolean(initial?.published)} /> Publish this project on your portfolio
      </label>
      <div className="cms-submit-row">
        <button className="cms-primary" type="submit" disabled={busy}>
          {busy ? (
            <>
              <span className="cms-spinner" aria-hidden="true" />
              {status === "uploading" ? "Uploading…" : "Saving…"}
            </>
          ) : initial ? (
            "Save changes"
          ) : (
            "Save project"
          )}
        </button>
        <p className="cms-status-msg" aria-live="polite" role="status">
          {message}
        </p>
      </div>
    </form>
  );
}

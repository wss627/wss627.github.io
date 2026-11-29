"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient, getAdminClient } from "../../lib/supabase/server";

export async function login(formData) {
  const supabase = await createClient();
  if (!supabase) redirect("/admin?error=setup");
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/admin?error=login");
  const { data: { user } } = await supabase.auth.getUser();
  const { data: admin } = await supabase.from("portfolio_admins").select("user_id").eq("user_id", user?.id).maybeSingle();
  if (!admin) {
    await supabase.auth.signOut();
    redirect("/admin?error=unauthorised");
  }
  redirect("/admin");
}

export async function logout() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/admin");
}

export async function saveProject(payload) {
  const session = await getAdminClient();
  if (!session) throw new Error("Not authorised");
  const allowedCategories = new Set(["graphic-design", "branding", "brand-collaborations", "youtube", "social-media", "digital-marketing"]);
  const categories = Array.isArray(payload.categories) ? [...new Set(payload.categories.filter((category) => allowedCategories.has(category)))] : [];
  if (!categories.length && allowedCategories.has(payload.category)) categories.push(payload.category);
  const videoPaths = Array.isArray(payload.video_paths) ? payload.video_paths.filter((path) => typeof path === "string" && path) : [];
  const videoUrls = Array.isArray(payload.video_urls) ? [...new Set(payload.video_urls.map((url) => String(url).trim()).filter(Boolean))] : [];
  for (const value of videoUrls) {
    let url;
    try { url = new URL(value); } catch { throw new Error("Enter valid https links for video platforms."); }
    if (url.protocol !== "https:") throw new Error("Video platform links must use https.");
  }
  const project = {
    title: String(payload.title || "").trim(),
    slug: String(payload.slug || "").trim().toLowerCase(),
    client: String(payload.client || "").trim() || null,
    category: categories[0] || "graphic-design",
    categories,
    cover_path: String(payload.cover_path || "").trim() || null,
    gallery_paths: Array.isArray(payload.gallery_paths) ? payload.gallery_paths.filter((x) => typeof x === "string") : [],
    video_paths: videoPaths,
    video_urls: videoUrls,
    video_path: videoPaths[0] || null,
    video_url: videoUrls[0] || null,
    video_orientation: payload.video_orientation === "vertical" ? "vertical" : "horizontal",
    media_ratio: ["landscape", "portrait", "square"].includes(payload.media_ratio) ? payload.media_ratio : "landscape",
    description: String(payload.description || "").trim(),
    role: String(payload.role || "").trim() || null,
    result: String(payload.result || "").trim() || null,
    tools: Array.isArray(payload.tools) ? payload.tools.map((x) => String(x).trim()).filter(Boolean) : [],
    project_date: String(payload.project_date || "").trim() || null,
    published: Boolean(payload.published),
    updated_at: new Date().toISOString(),
  };
  if (payload.view_count !== "" && payload.view_count != null) {
    const viewCount = Number(payload.view_count);
    if (!Number.isSafeInteger(viewCount) || viewCount < 0) throw new Error("Enter a valid non-negative whole-number view count.");
    project.view_count = viewCount;
  }
  if (!project.title || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project.slug) || !project.description) throw new Error("Add a title, a URL-friendly slug, and a description.");
  const id = String(payload.id || "").trim();
  const query = session.supabase.from("portfolio_projects");
  const { error } = id
    ? await query.update(project).eq("id", id)
    : await query.insert({ ...project, created_by: session.user.id });
  if (error) throw new Error(error.message);
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath(`/projects/${project.slug}`);
}

export async function setPublished(id, published) {
  const session = await getAdminClient();
  if (!session) throw new Error("Not authorised");
  const { error } = await session.supabase.from("portfolio_projects").update({ published, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/"); revalidatePath("/admin");
}

export async function deleteProject(id) {
  const session = await getAdminClient();
  if (!session) throw new Error("Not authorised");
  const { data: project } = await session.supabase.from("portfolio_projects").select("cover_path,gallery_paths,video_path,video_paths").eq("id", id).maybeSingle();
  const paths = [project?.cover_path, ...(project?.gallery_paths || []), ...(project?.video_paths || []), project?.video_path].filter(Boolean);
  if (paths.length) await session.supabase.storage.from("portfolio-media").remove(paths);
  const { error } = await session.supabase.from("portfolio_projects").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/"); revalidatePath("/admin");
}

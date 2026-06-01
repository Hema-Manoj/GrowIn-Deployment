import { NextRequest }         from "next/server";
import { triggerReEmbed, callEdgeFunction, createAuthorizedAdminContext } from "@/lib/supabase/server";
import { verifyThreadOwnership } from "../../threads";
type Params = { params: Promise<{ thread_id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;
    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const thread = await verifyThreadOwnership(supabase as never, thread_id, user.id);

    type UserProfile = {
      role: string | null;
      college: string | null;
      college_tier: string | null;
    };

    type CurrentRole = {
      title: string | null;
      company: string | null;
      company_type: string | null;
      domain: string | null;
    };

    if (thread.status === "published") {
      return Response.json({ error: "Thread is already published" }, { status: 409 });
    }

     const { data: sections, error: secErr } = await supabase
       .from("thread_sections")
       .select("id, content")
       .eq("thread_id", thread_id);

     if (secErr) throw new Error(secErr.message);

     const validSections = (sections ?? []).filter((s) => s.content?.trim().length > 0);
     if (validSections.length === 0) {
       return Response.json(
         { error: "Thread must have at least one section with content before publishing" },
        { status: 422 }
       );
     }

    const [{ data: userProfile, error: userProfileErr }, { data: currentRole, error: currentRoleErr }] = await Promise.all([
      supabase
        .from("users")
        .select("role, college, college_tier")
        .eq("id", user.id)
        .single(),

      supabase
        .from("roles")
        .select("title, company, company_type, domain")
        .eq("user_id", user.id)
        .eq("status", "current")
        .single(),
    ]);

    if (userProfileErr) throw new Error(userProfileErr.message);
    if (currentRoleErr && currentRoleErr.code !== "PGRST116") throw new Error(currentRoleErr.message);

    const profile = userProfile as UserProfile | null;
    const role = currentRole as CurrentRole | null;

    const publishPayload: Record<string, unknown> = {
      status: "published",
      is_visible: true,
    };

    // Pioneer publish enrichment: copy metadata from onboarding profile and current role.
    if (profile?.role === "pioneer") {
      const resolvedTargetRole = role?.title?.trim();
      const resolvedCompany = role?.company?.trim();
      const resolvedCompanyType = role?.company_type?.trim();
      const resolvedDomain = role?.domain?.trim();
      const resolvedCollege = profile?.college?.trim();

      if (resolvedTargetRole) publishPayload.target_role = resolvedTargetRole;
      if (resolvedCompany) publishPayload.company = resolvedCompany;
      if (resolvedCompanyType) publishPayload.target_company_type = resolvedCompanyType;
      if (resolvedTargetRole) publishPayload.role = resolvedTargetRole;
      if (resolvedDomain) publishPayload.domain = resolvedDomain;
      if (resolvedCollege) publishPayload.college = resolvedCollege;
      if (profile?.college_tier) publishPayload.college_tier = profile.college_tier;
    }

    const { error: publishErr } = await supabase
      .from("threads")
      .update(publishPayload)
      .eq("id", thread_id);

    if (publishErr) throw new Error(publishErr.message);

    const { count } = await supabase
      .from("threads")
      .select("id", { count: "exact", head: true })
      .eq("pioneer_id", thread.pioneer_id)
      .eq("status", "published");

    if ((count ?? 0) === 1) {
      await supabase
        .from("users")
        .update({ role: "pioneer" })
        .eq("id", thread.pioneer_id);
    }

type ThreadIdentity = { pioneer_identity_embedding?: string | null };
    const wasIdentityNull = (thread as ThreadIdentity).pioneer_identity_embedding == null;
    if (wasIdentityNull) {
      callEdgeFunction(
        "embed_pioneer_identity",
        { thread_id },
        `[embed_pioneer_identity] ${thread_id}`
      ).catch((e) => console.error(`[embed_pioneer_identity] ${thread_id} failed`, e));
    }

    await triggerReEmbed(thread_id);

    return Response.json({
      success:    true,
      thread_id,
      status:     "published",
      is_pioneer: (count ?? 0) === 1,
    });

  } catch (err: unknown) {
    console.error("[POST /publish]", err);
    const e = err as Error & { status?: number };
    return Response.json({ error: e.message }, { status: e.status ?? 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const { thread_id } = await params;
    const { user, admin: supabase } = await createAuthorizedAdminContext();
    const thread = await verifyThreadOwnership(supabase as never, thread_id, user.id);

    if (thread.status !== "published") {
      return Response.json(
        { error: "Thread must be published before archiving" },
        { status: 409 }
      );
    }

    const { error: archiveErr } = await supabase
      .from("threads")
      .update({ status: "archived", is_visible: false })
      .eq("id", thread_id);

    if (archiveErr) throw new Error(archiveErr.message);

    return Response.json({
      success: true,
      thread_id,
      status: "archived",
      is_visible: false,
    });

  } catch (err: unknown) {
    console.error("[DELETE /publish]", err);
    const e = err as Error & { status?: number };
    return Response.json({ error: e.message }, { status: e.status ?? 500 });
  }
}
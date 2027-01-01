// Handles project management actions such as duplicate, rename, trash and restore.
export function dashboardRoutes(app, store) {
  app.get("/editor/dashboard", async () => {
    const items = store.all().map((p) => {
      const { entities, studio, links } = JSON.parse(p.schema);
      return {
        id: p.id,
        name: p.name,
        tables: entities.length,
        links: links.length,
        rows: Object.values(JSON.parse(p.dataset)).reduce(
          (sum, t) => sum + t.length,
          0,
        ),
        checks: studio?.runs?.length ?? 0,
        updated: p.updated,
        removed: !!p.removed,
        shared: !!store.access(p.id),
      };
    });
    return { items, guests: (await store.guests?.()) ?? [] };
  });
  app.post("/editor/dashboard", async (req, reply) => {
    const { id, action, name } = req.body ?? {};
    const source =
      action === "import"
        ? await store.guest?.(id)
        : store.all().find((p) => p.id === id);
    if (!source)
      return reply.code(404).send({ message: "Project unavailable." });
    if (action === "trash" || action === "restore") {
      store.trash(id, action === "trash");
      return { ok: true };
    }
    if (
      !["copy", "import", "rename"].includes(action) ||
      source.removed ||
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 60
    )
      return reply
        .code(422)
        .send({ message: "Use a name up to 60 characters." });
    const schema = JSON.parse(source.schema);
    if (action === "copy" && schema.studio) schema.studio.runs = [];
    try {
      return {
        id: store.save(action === "rename" ? id : null, [
          name.trim(),
          JSON.stringify(schema),
          source.dataset,
        ]),
      };
    } catch (e) {
      if (e.message.includes("UNIQUE"))
        return reply
          .code(409)
          .send({ message: "Name already in use, including Trash." });
      throw e;
    }
  });
}

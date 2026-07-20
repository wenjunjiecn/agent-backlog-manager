-- CreateTable
CREATE TABLE "projects" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "description" TEXT,
    "color" TEXT NOT NULL DEFAULT '#6366f1',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_by" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "projects_key_key" ON "projects"("key");

-- CreateIndex
CREATE INDEX "projects_status_idx" ON "projects"("status");

-- AddColumn: stories.project_id
ALTER TABLE "stories" ADD COLUMN "project_id" INTEGER;

-- CreateIndex: stories.project_id
CREATE INDEX "stories_project_id_idx" ON "stories"("project_id");

-- AddColumn: sprints.project_id
ALTER TABLE "sprints" ADD COLUMN "project_id" INTEGER;

-- CreateIndex: sprints.project_id
CREATE INDEX "sprints_project_id_idx" ON "sprints"("project_id");

-- ForeignKey: stories.project_id -> projects.id
-- SQLite does not support adding FK constraints via ALTER TABLE on existing tables.
-- The Prisma client will handle the relation at the application level.
-- For new SQLite databases, this is created inline in the table definition.

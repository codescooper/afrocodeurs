import type { AuditAction, EntityType, Prisma } from "@prisma/client";

import { db } from "@/lib/db";

type AuditInput = {
  actorId: string;
  action: AuditAction;
  entityType: EntityType;
  entityId: string;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
  metadata?: Prisma.InputJsonValue;
};

type AuditClient = { auditLog: Pick<typeof db.auditLog, "create"> };

/**
 * Interface unique de l'historique : toute mutation utilisateur passe ici.
 * Passer le client d'une transaction pour rendre l'audit atomique avec la mutation.
 */
export async function recordAudit(input: AuditInput, client: AuditClient = db) {
  return client.auditLog.create({
    data: {
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      before: input.before,
      after: input.after,
      metadata: input.metadata,
    },
  });
}

import { randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { AuditService } from "../admin/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { InstructorContentService } from "./instructor-content.service";

const prisma = new PrismaService();
const content = new InstructorContentService(prisma, new AuditService(prisma));
const prefix = "draft_" + randomUUID();
async function assignment(suffix: string) {
  const name = prefix + suffix;
  const user = await prisma.user.create({ data: {
    username: name, usernameNormalized: name, email: name + "@example.test",
    displayName: name, role: "INSTRUCTOR",
  } });
  const profile = await prisma.instructorProfile.create({ data: {
    userId: user.id, publicName: name, status: "ACTIVE",
  } });
  const course = await prisma.course.create({ data: { title: name, slug: name } });
  await prisma.courseInstructor.create({ data: { courseId: course.id, instructorProfileId: profile.id } });
  const chapter = await prisma.curriculumModule.create({ data: { courseId: course.id, title: name } });
  return { profile, course, chapter };
}
afterAll(async () => {
  await prisma.course.deleteMany({ where: { slug: { startsWith: prefix } } });
  await prisma.user.deleteMany({ where: { username: { startsWith: prefix } } });
  await prisma.$disconnect();
});
it("B04-INS-002 keeps edits within the assigned course and the author's editable draft", async () => {
  const author = await assignment("a");
  const other = await assignment("b");
  const lesson = await content.createDraftLesson(author.profile.id, { courseId: author.course.id, title: "پیش‌نویس" });
  await expect(content.updateDraftLesson(other.profile.id, lesson.id, { title: "ویرایش" })).rejects.toMatchObject({status: 403});
  await expect(content.updateDraftLesson(author.profile.id, lesson.id, { moduleId: other.chapter.id })).rejects.toMatchObject({status: 400});
  await content.updateDraftLesson(author.profile.id, lesson.id, { moduleId: author.chapter.id, title: "جلسهٔ اول" });
  await expect(content.submitLesson(author.profile.id, lesson.id)).rejects.toMatchObject({status: 400});
  const persisted = await prisma.lesson.findUniqueOrThrow({ where: { id: lesson.id } });
  expect(persisted).toMatchObject({title: "جلسهٔ اول", moduleId: author.chapter.id, reviewStatus: "DRAFT"});
});

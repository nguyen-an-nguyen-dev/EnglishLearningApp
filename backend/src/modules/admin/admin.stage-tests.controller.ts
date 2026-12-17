import type { RequestHandler } from 'express';
import { normalizeSqlInteger } from '../../db/sql';
import { HttpError } from '../../middleware/error-handler';
import * as service from './admin.stage-tests.service';
import {
  parseBankQuestionInput,
  parseId,
  parseQuestionIdsList,
  parseStageTestCreate,
  parseStageTestPatch,
} from './admin.stage-tests.validation';

export const listStageTests: RequestHandler = async (request, response, next) => {
  try {
    const stageId = request.query.stageId ? parseId(request.query.stageId, 'stageId') : undefined;
    const rawStatus = String(request.query.status ?? 'all');
    const status = (['all', 'published', 'draft', 'archived'] as const).includes(rawStatus as 'all')
      ? (rawStatus as 'all' | 'published' | 'draft' | 'archived')
      : 'all';
    const search = typeof request.query.search === 'string' && request.query.search.trim()
      ? request.query.search.trim()
      : undefined;
    const pageSize = Math.min(100, normalizeSqlInteger(request.query.pageSize, 20, 1));
    const maxPage = Math.floor(Number.MAX_SAFE_INTEGER / pageSize);
    const page = Math.min(normalizeSqlInteger(request.query.page, 1, 1), maxPage);

    const data = await service.listStageTests({ stageId, status, search, page, pageSize });
    response.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getStageTestDetail: RequestHandler = async (request, response, next) => {
  try {
    const testId = parseId(request.params.testId, 'test ID');
    const data = await service.getStageTestDetail(testId);
    response.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const createStageTest: RequestHandler = async (request, response, next) => {
  try {
    const input = parseStageTestCreate(request.body);
    const test = await service.createStageTest(input);
    response.status(201).json({ success: true, data: { test } });
  } catch (error) {
    next(error);
  }
};

export const updateStageTest: RequestHandler = async (request, response, next) => {
  try {
    const testId = parseId(request.params.testId, 'test ID');
    const patch = parseStageTestPatch(request.body);
    const test = await service.updateStageTest(testId, patch);
    response.json({ success: true, data: { test } });
  } catch (error) {
    next(error);
  }
};

export const publishStageTest: RequestHandler = async (request, response, next) => {
  try {
    const testId = parseId(request.params.testId, 'test ID');
    const test = await service.publishStageTest(testId);
    response.json({ success: true, data: { test } });
  } catch (error) {
    next(error);
  }
};

export const unpublishStageTest: RequestHandler = async (request, response, next) => {
  try {
    const testId = parseId(request.params.testId, 'test ID');
    const test = await service.unpublishStageTest(testId);
    response.json({ success: true, data: { test } });
  } catch (error) {
    next(error);
  }
};

export const duplicateStageTest: RequestHandler = async (request, response, next) => {
  try {
    const testId = parseId(request.params.testId, 'test ID');
    const test = await service.duplicateStageTest(testId);
    response.status(201).json({ success: true, data: { test } });
  } catch (error) {
    next(error);
  }
};

export const deleteStageTest: RequestHandler = async (request, response, next) => {
  try {
    const testId = parseId(request.params.testId, 'test ID');
    const result = await service.deleteStageTest(testId);
    response.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const assignTestQuestions: RequestHandler = async (request, response, next) => {
  try {
    const testId = parseId(request.params.testId, 'test ID');
    const questionIds = parseQuestionIdsList(request.body);
    const data = await service.assignTestQuestions(testId, questionIds);
    response.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getStageTestAnalytics: RequestHandler = async (request, response, next) => {
  try {
    const testId = parseId(request.params.testId, 'test ID');
    const analytics = await service.getStageTestAnalytics(testId);
    response.json({ success: true, data: { analytics } });
  } catch (error) {
    next(error);
  }
};

export const listStageQuestionBank: RequestHandler = async (request, response, next) => {
  try {
    const stageId = parseId(request.params.stageId, 'stage ID');
    const skill = typeof request.query.skill === 'string' && request.query.skill ? request.query.skill : undefined;
    const difficultyLevel = request.query.difficultyLevel ? Number(request.query.difficultyLevel) : undefined;
    const isForFinalTest = request.query.isForFinalTest === 'true'
      ? true
      : request.query.isForFinalTest === 'false'
        ? false
        : undefined;
    const search = typeof request.query.search === 'string' && request.query.search.trim()
      ? request.query.search.trim()
      : undefined;
    const includeArchived = request.query.includeArchived === 'true';

    const questions = await service.listStageQuestionBank({
      stageId,
      skill,
      difficultyLevel: Number.isInteger(difficultyLevel) ? difficultyLevel : undefined,
      isForFinalTest,
      search,
      includeArchived,
    });
    response.json({ success: true, data: { questions } });
  } catch (error) {
    next(error);
  }
};

export const createBankQuestion: RequestHandler = async (request, response, next) => {
  try {
    const stageId = parseId(request.params.stageId, 'stage ID');
    const input = parseBankQuestionInput(request.body);
    const question = await service.createBankQuestion(stageId, input);
    response.status(201).json({ success: true, data: { question } });
  } catch (error) {
    next(error);
  }
};

export const updateBankQuestion: RequestHandler = async (request, response, next) => {
  try {
    const questionId = parseId(request.params.questionId, 'question ID');
    const input = parseBankQuestionInput(request.body);
    const question = await service.updateBankQuestion(questionId, input);
    response.json({ success: true, data: { question } });
  } catch (error) {
    next(error);
  }
};

export const deleteBankQuestion: RequestHandler = async (request, response, next) => {
  try {
    const questionId = parseId(request.params.questionId, 'question ID');
    const result = await service.deleteBankQuestion(questionId);
    response.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const importBankQuestions: RequestHandler = async (request, response, next) => {
  try {
    const stageId = parseId(request.params.stageId, 'stage ID');
    const body = request.body as Record<string, unknown> | undefined;
    const items = Array.isArray(body?.questions) ? body.questions : Array.isArray(request.body) ? request.body : null;
    if (!items) throw new HttpError(422, 'Provide a `questions` array to import.');
    const result = await service.importBankQuestions(stageId, items);
    response.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const exportBankQuestions: RequestHandler = async (request, response, next) => {
  try {
    const stageId = parseId(request.params.stageId, 'stage ID');
    const format = String(request.query.format ?? 'json').toLowerCase();
    const questions = await service.listStageQuestionBank({ stageId });
    if (format === 'csv') {
      const csv = service.formatBankQuestionsCsv(questions);
      response.setHeader('Content-Type', 'text/csv; charset=utf-8');
      response.setHeader('Content-Disposition', `attachment; filename="stage-${stageId}-questions.csv"`);
      response.send(csv);
      return;
    }
    response.json({ success: true, data: { stage_id: stageId, questions } });
  } catch (error) {
    next(error);
  }
};

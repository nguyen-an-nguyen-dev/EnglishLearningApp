import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import { AudioModule, RecordingPresets, useAudioRecorder } from 'expo-audio';
import * as Speech from 'expo-speech';
import { Ionicons } from '@expo/vector-icons';
import { useGlobalSearchParams, useRouter, useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/Colors';
import { interceptArenaNavigation } from '@/services/arena-navigation';
import { useAuth } from '@/contexts/auth-context';
import { useAppTheme } from '@/contexts/theme-context';
import { useBuddyVideoPage } from '@/contexts/buddy-video-context';
import {
  createAiChat,
  deleteAiChat,
  getAiChat,
  getAiFeedback,
  getStudyPlan,
  listAiChats,
  sendAiMessage,
  type AiChat,
  type AiChatAction,
  type AiFeedback,
  type AiMessage,
  type ChatContext,
  type ChatIntent,
  type ChatTab,
  type StudyPlan,
  type StudyStep,
} from '@/services/ai';
import { aiDestination, planDestination, replyActions, type AiDestination } from '@/services/aiDestinations';
import { fetchLessonDetail, fetchUserProgress, type Lesson, type UserProgress } from '@/services/learning';
import { transcribeAudioFile } from '@/services/speech';

type BuddyView = 'chat' | 'plan' | 'history';
type BuddyBubble = {
  id: number | string;
  role: 'USER' | 'AI';
  content: string;
  feedback?: AiFeedback[];
  actions?: AiChatAction[];
};
type QuickAction = {
  key: string;
  label: string;
  prompt: string;
  intent: ChatIntent;
};

const LAUNCHER_SIZE = 82;
const TAB_BAR_HEIGHT = 68;
const HINTS = ['Ê, học chút không?', 'Có 3 việc hôm nay nè', 'Mình sửa lỗi giúp nha'];

function quickActions(tab: ChatTab): QuickAction[] {
  const plan: QuickAction = {
    key: 'plan',
    label: 'Học gì trước?',
    prompt: 'Hôm nay mình nên học gì trước, học như thế nào, và mỗi việc tốn bao lâu?',
    intent: 'plan',
  };
  const how: QuickAction = {
    key: 'how',
    label: 'Học kiểu gì?',
    prompt: 'Đang ở màn hình này thì mình nên học như thế nào cho hiệu quả?',
    intent: 'how',
  };
  const explain: QuickAction = {
    key: 'explain',
    label: 'Giảng lại chủ đề',
    prompt: 'Giải thích ngắn gọn chủ đề mình đang xem, kèm vài fact thú vị và một ví dụ tiếng Anh dễ hiểu.',
    intent: 'explain',
  };
  const practice: QuickAction = {
    key: 'practice',
    label: 'Ra bài tập nha',
    prompt: 'Ra cho mình một bài tập ngắn đúng trình độ của mình, rồi giấu đáp án ở cuối.',
    intent: 'practice',
  };
  const video: QuickAction = {
    key: 'video',
    label: 'Nói về video này',
    prompt: 'Video mình đang xem nói về gì, và mình nên chú ý những từ nào khi nghe?',
    intent: 'explain',
  };
  const word: QuickAction = {
    key: 'word',
    label: 'Giải thích từ này',
    prompt: 'Giải thích từ hoặc đoạn mình đang dịch, kèm cách dùng trong câu.',
    intent: 'explain',
  };
  const recap: QuickAction = {
    key: 'recap',
    label: 'Đọc kết quả của mình',
    prompt: 'Đọc giúp mình kết quả học tập hiện tại và nói xem mình đang mạnh, yếu ở đâu.',
    intent: 'explain',
  };
  const next: QuickAction = {
    key: 'next',
    label: 'Lộ trình tiếp theo',
    prompt: 'Sau những gì đã học, lộ trình tiếp theo của mình nên đi theo hướng nào?',
    intent: 'plan',
  };

  switch (tab) {
    case 'videos':
      return [video, how, practice];
    case 'translate':
      return [word, practice, plan];
    case 'compete':
      return [how, practice, plan];
    case 'rankings':
    case 'profile':
      return [recap, next, how];
    default:
      return [plan, how, explain];
  }
}

function toBubbles(messages: AiMessage[], feedback: AiFeedback[] = []): BuddyBubble[] {
  let questionId: number | undefined;
  return messages.map(({ id, role, content, actions }) => {
    if (role === 'USER') questionId = id;
    return { id, role, content, actions,
      feedback: role === 'AI' ? feedback.filter(({ message_id }) => message_id === questionId) : undefined };
  });
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

function feedbackLabel(type: AiFeedback['type']): string {
  return {
    GRAMMAR: 'Ngữ pháp',
    VOCABULARY: 'Từ vựng',
    TENSE: 'Thì',
    WORD_ORDER: 'Trật tự từ',
    OTHER: 'Gợi ý',
  }[type];
}

export default function FloatingStudyBuddy() {
  const { theme } = useAppTheme();
  const colors = Colors[theme];
  const dark = theme === 'dark';
  const { token, user } = useAuth();
  const videoPage = useBuddyVideoPage();
  const router = useRouter();
  const segments = useSegments();
  const params = useGlobalSearchParams<{ id?: string }>();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const [visible, setVisible] = useState(false);
  const [view, setView] = useState<BuddyView>('chat');
  const [hintIndex, setHintIndex] = useState(0);
  const [position, setPosition] = useState(() => ({
    x: Math.max(8, width - LAUNCHER_SIZE - 8),
    y: Math.max(insets.top + 8, height - insets.bottom - TAB_BAR_HEIGHT - LAUNCHER_SIZE - 8),
  }));
  const [chats, setChats] = useState<AiChat[]>([]);
  const [activeChatId, setActiveChatId] = useState<number | null>(null);
  const [bubbles, setBubbles] = useState<BuddyBubble[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [transcribingVoice, setTranscribingVoice] = useState(false);
  const [draft, setDraft] = useState<{ chatId: number; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);

  const initializedRef = useRef(false);
  const openedPlanRef = useRef(false);
  const planInFlightRef = useRef(false);
  const selectionRef = useRef<{ chatId: number | null }>({ chatId: null });
  const sendingRef = useRef(false);
  const followReply = useRef(true);
  const positionRef = useRef(position);
  const dragOriginRef = useRef(position);
  const movedRef = useRef(false);
  const threadRef = useRef<ScrollViewInstance | null>(null);
  const breathe = useRef(new Animated.Value(0)).current;
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recordingVoiceRef = useRef(false);
  const startingVoiceRef = useRef(false);
  const transcriptionAbortRef = useRef<AbortController | null>(null);
  const visibleRef = useRef(false);

  const route = segments.map(String).join('/');
  const inReview = segments.some((segment) => String(segment) === 'review');
  const routeTab: ChatTab = route.includes('battle') || route.includes('arena')
    ? 'compete'
    : route.includes('translate')
      ? 'translate'
      : route.includes('ranking')
        ? 'rankings'
        : route.includes('talk')
          ? 'videos'
          : route.includes('settings') || inReview
            ? 'profile'
            : 'study';
  const inTabs = segments.some((segment) => String(segment) === '(tabs)');

  const nextLesson = useMemo(
    () => progress?.stages.flatMap((stage) => stage.lessons)
      .find((item) => item.state.status !== 'completed'),
    [progress],
  );
  const focusLabel = route.includes('lesson')
    ? lesson?.title ?? nextLesson?.title ?? 'Bài học'
    : routeTab === 'translate'
      ? 'Dịch tài liệu'
      : routeTab === 'compete'
        ? 'Đấu trường từ vựng'
        : routeTab === 'rankings'
          ? 'Bảng xếp hạng'
          : routeTab === 'videos'
            ? videoPage?.focus ?? 'Học video'
            : routeTab === 'profile'
              ? inReview ? 'Ôn tập đến hạn' : 'Hồ sơ cá nhân'
              : nextLesson?.title ?? 'Lộ trình học';
  const actions = useMemo(() => quickActions(routeTab), [routeTab]);
  const draftText = draft?.chatId === activeChatId ? draft.text : '';
  const threadBubbles: BuddyBubble[] = draftText
    ? [...bubbles, { id: 'draft', role: 'AI', content: draftText }]
    : bubbles;
  const panelBackground = { backgroundColor: colors.cardBackground, borderColor: colors.border };
  const softBackground = { backgroundColor: dark ? '#13212B' : '#F3FAFC' };
  const panelHeight = Math.max(360, Math.min(640, height - insets.top - insets.bottom - 28));
  const launcherBounds = useRef({ width, height, top: insets.top, bottom: insets.bottom, inTabs });
  launcherBounds.current = { width, height, top: insets.top, bottom: insets.bottom, inTabs };

  useEffect(() => {
    const minY = insets.top + 8;
    const maxY = Math.max(minY, height - insets.bottom - (inTabs ? TAB_BAR_HEIGHT : 8) - LAUNCHER_SIZE);
    setPosition((current) => {
      const next = {
        x: Math.min(Math.max(0, current.x), Math.max(0, width - LAUNCHER_SIZE)),
        y: Math.min(Math.max(minY, current.y), maxY),
      };
      positionRef.current = next;
      return next;
    });
  }, [height, inTabs, insets.bottom, insets.top, width]);

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 2100, useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 2100, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [breathe]);

  useEffect(() => {
    const timer = setInterval(() => setHintIndex((current) => (current + 1) % HINTS.length), 7000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => () => {
    transcriptionAbortRef.current?.abort();
    Speech.stop();
    if (recordingVoiceRef.current) {
      recordingVoiceRef.current = false;
      void audioRecorder.stop().catch((stopError: unknown) => {
        console.warn('Could not stop Bác Turbo voice recording on unmount:', stopError);
      });
    }
    void AudioModule.setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch((modeError: unknown) => {
      console.warn('Could not restore audio mode on unmount:', modeError);
    });
  }, [audioRecorder]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    void fetchUserProgress()
      .then((data) => {
        if (active) setProgress(data);
      })
      .catch((loadError: unknown) => {
        console.warn('Could not load learning context for Bác Turbo:', loadError);
      });
    return () => { active = false; };
  }, [token]);

  const rawLessonId = Array.isArray(params.id) ? params.id[0] : params.id;
  const lessonId = route.includes('lesson') ? Number(rawLessonId) : NaN;
  useEffect(() => {
    if (!Number.isInteger(lessonId) || lessonId < 1) {
      setLesson(null);
      return;
    }
    let active = true;
    void fetchLessonDetail(lessonId)
      .then((data) => {
        if (active) setLesson(data);
      })
      .catch((loadError: unknown) => {
        console.warn('Could not load current lesson context for Bác Turbo:', loadError);
      });
    return () => { active = false; };
  }, [lessonId]);

  const chatContext: ChatContext = useMemo(() => {
    if (route.includes('lesson')) {
      return {
        tab: 'study',
        surface: 'mobile',
        focus: lesson ? `Bài học: ${lesson.title}` : `Bài học: ${focusLabel}`,
        detail: [
          'Người dùng đang làm bài học tương tác trên ứng dụng di động.',
          lesson ? `Tên bài học: "${lesson.title}"` : '',
          lesson ? `Chủ đề: ${lesson.topic}` : '',
          lesson ? `Số câu hỏi: ${lesson.total_questions}` : '',
        ].filter(Boolean).join(' | '),
      };
    }
    const tabDetails: Record<ChatTab, string> = {
      study: `Người dùng đang ở lộ trình học tiếng Anh.${nextLesson ? ` Bài tiếp theo: "${nextLesson.title}".` : ''}`,
      videos: 'Người dùng đang ở màn Học video trên ứng dụng di động, có thư viện, video riêng tư và Sổ từ.',
      translate: 'Người dùng đang ở công cụ dịch Anh - Việt trên ứng dụng di động.',
      compete: 'Người dùng đang ở khu vực đấu trường từ vựng 1v1 trên ứng dụng di động.',
      rankings: 'Người dùng đang xem bảng xếp hạng trên ứng dụng di động.',
      profile: inReview ? 'Người dùng đang ôn từ và câu hỏi đến hạn.' : 'Người dùng đang ở khu vực hồ sơ và cài đặt trên ứng dụng di động.',
    };
    return {
      tab: routeTab,
      surface: 'mobile',
      focus: focusLabel,
      detail: [
        tabDetails[routeTab],
        routeTab === 'videos' ? videoPage?.detail : undefined,
        user?.name ? `Tên học viên: ${user.name}` : '',
        routeTab === 'study' && progress
          ? `Tiến độ: ${progress.completed_lesson_ids.length}/${progress.stages.reduce((sum, stage) => sum + stage.lessons.length, 0)} bài học.`
          : '',
      ].filter(Boolean).join(' | '),
    };
  }, [focusLabel, inReview, lesson, nextLesson, progress, route, routeTab, user?.name, videoPage?.detail]);

  const loadPlan = useCallback(async () => {
    if (planInFlightRef.current) return;
    planInFlightRef.current = true;
    setPlanLoading(true);
    setPlanError(null);
    try {
      setPlan(await getStudyPlan(setPlan));
    } catch (loadError) {
      setPlanError(loadError instanceof Error ? loadError.message : 'Không tải được kế hoạch học.');
    } finally {
      planInFlightRef.current = false;
      setPlanLoading(false);
    }
  }, []);

  const selectChat = useCallback((chatId: number | null) => {
    const selection = { chatId };
    selectionRef.current = selection;
    followReply.current = true;
    setActiveChatId(chatId);
    return selection;
  }, []);

  const loadChats = useCallback(async () => {
    const selection = selectionRef.current;
    setHistoryError(null);
    try {
      const list = (await listAiChats()).filter((chat) => chat.topic === 'STUDY_COACH');
      setChats(list);
      const latest = list[0];
      if (latest) {
        const data = await getAiChat(latest.id);
        if (selectionRef.current === selection) {
          selectChat(latest.id);
          setBubbles(toBubbles(data.messages));
        }
      } else if (selectionRef.current === selection) {
        setBubbles([]);
      }
    } catch (loadError) {
      setHistoryError(loadError instanceof Error ? loadError.message : 'Không thể tải lịch sử hội thoại.');
    }
  }, [selectChat]);

  useEffect(() => {
    if (!visible) {
      openedPlanRef.current = false;
      return;
    }
    if (!initializedRef.current) {
      initializedRef.current = true;
      void loadChats();
    }
    if (view === 'plan' && !openedPlanRef.current) {
      openedPlanRef.current = true;
      void loadPlan();
    }
  }, [loadChats, loadPlan, view, visible]);

  useEffect(() => {
    if (view === 'chat' && followReply.current) threadRef.current?.scrollToEnd({ animated: true });
  }, [bubbles, sending, view]);

  const openBuddy = useCallback(() => {
    visibleRef.current = true;
    setView('chat');
    setVisible(true);
  }, []);

  const closeBuddy = useCallback(() => {
    Keyboard.dismiss();
    visibleRef.current = false;
    transcriptionAbortRef.current?.abort();
    transcriptionAbortRef.current = null;
    Speech.stop();
    if (recordingVoiceRef.current) {
      recordingVoiceRef.current = false;
      setRecordingVoice(false);
      void audioRecorder.stop().catch((stopError: unknown) => {
        console.warn('Could not stop Bác Turbo voice recording:', stopError);
      });
    }
    void AudioModule.setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch((modeError: unknown) => {
      console.warn('Could not restore audio mode after closing Bác Turbo:', modeError);
    });
    setVisible(false);
  }, [audioRecorder]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: (_event, gesture) =>
        Math.abs(gesture.dx) > 5 || Math.abs(gesture.dy) > 5,
      onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > 5 || Math.abs(gesture.dy) > 5,
      onPanResponderGrant: () => {
        dragOriginRef.current = positionRef.current;
        movedRef.current = false;
      },
      onPanResponderMove: (_event, gesture) => {
        if (Math.abs(gesture.dx) > 5 || Math.abs(gesture.dy) > 5) movedRef.current = true;
        const bounds = launcherBounds.current;
        const minY = bounds.top + 8;
        const maxY = Math.max(
          minY,
          bounds.height - bounds.bottom - (bounds.inTabs ? TAB_BAR_HEIGHT : 8) - LAUNCHER_SIZE,
        );
        const next = {
          x: Math.min(Math.max(0, dragOriginRef.current.x + gesture.dx), Math.max(0, bounds.width - LAUNCHER_SIZE)),
          y: Math.min(Math.max(minY, dragOriginRef.current.y + gesture.dy), maxY),
        };
        positionRef.current = next;
        setPosition(next);
      },
      onPanResponderRelease: (_event, gesture) => {
        if (Math.abs(gesture.dx) <= 5 && Math.abs(gesture.dy) <= 5 && !movedRef.current) openBuddy();
        movedRef.current = false;
      },
      onPanResponderTerminate: () => { movedRef.current = false; },
    }),
  ).current;

  async function send(
    text: string,
    intent: ChatIntent = 'chat',
    options: { speakReply?: boolean } = {},
  ) {
    const trimmed = text.trim();
    if (!trimmed || sendingRef.current) return;
    Speech.stop();
    sendingRef.current = true;
    let selection = selectChat(selectionRef.current.chatId);
    setSending(true);
    setDraft(null);
    setError(null);
    const optimisticId = `local-${Date.now()}`;
    setBubbles((current) => [...current, { id: optimisticId, role: 'USER', content: trimmed }]);
    setInput('');
    try {
      let chatId = selection.chatId;
      if (!chatId) {
        const chat = await createAiChat('STUDY_COACH');
        chatId = chat.id;
        if (selectionRef.current === selection) selection = selectChat(chat.id);
        setChats((current) => [chat, ...current]);
      }
      const replyChatId = chatId;
      const result = await sendAiMessage(chatId, trimmed, intent, chatContext,
        (text) => setDraft({ chatId: replyChatId, text }));
      if (selectionRef.current.chatId === replyChatId) {
        setBubbles((current) => [
          ...current.filter(({ id }) => id !== optimisticId && id !== result.userMessage.id && id !== result.aiMessage.id),
          { id: result.userMessage.id, role: 'USER', content: result.userMessage.content },
          {
            id: result.aiMessage.id,
            role: 'AI',
            content: result.aiMessage.content,
            feedback: result.feedback,
            actions: replyActions(result),
          },
        ]);
        if (options.speakReply && visibleRef.current) {
          Speech.speak(result.aiMessage.content, { language: 'vi-VN', rate: 0.96 });
        }
      }
      void refreshChats();
    } catch (sendError) {
      setBubbles((current) => current.filter((bubble) => bubble.id !== optimisticId));
      if (selectionRef.current === selection) setInput(trimmed);
      setError(sendError instanceof Error ? sendError.message : 'Tin nhắn chưa gửi được. Thử lại nhé.');
    } finally {
      sendingRef.current = false;
      setDraft(null);
      setSending(false);
    }
  }

  async function toggleVoiceCapture() {
    if (recordingVoiceRef.current) {
      recordingVoiceRef.current = false;
      setRecordingVoice(false);
      setTranscribingVoice(true);
      const controller = new AbortController();
      transcriptionAbortRef.current = controller;
      try {
        await audioRecorder.stop();
        const uri = audioRecorder.uri;
        if (!uri) throw new Error('Không lưu được đoạn ghi âm. Hãy thử lại nhé.');
        if (!token) throw new Error('Bạn cần đăng nhập lại để gửi giọng nói.');
        const transcript = await transcribeAudioFile(uri, token, controller.signal);
        if (controller.signal.aborted) return;
        const text = transcript.text.trim();
        if (!text) {
          setError('Mình chưa nghe rõ. Hãy thử nói lại nhé.');
          return;
        }
        await send(text, 'chat', { speakReply: true });
      } catch (voiceError) {
        if (!controller.signal.aborted) {
          setError(voiceError instanceof Error ? voiceError.message : 'Không thể xử lý giọng nói. Hãy thử lại nhé.');
        }
      } finally {
        if (transcriptionAbortRef.current === controller) transcriptionAbortRef.current = null;
        setTranscribingVoice(false);
        void AudioModule.setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch((modeError: unknown) => {
          console.warn('Could not restore audio mode after recording:', modeError);
        });
      }
      return;
    }

    if (sendingRef.current || transcribingVoice || startingVoiceRef.current) return;
    startingVoiceRef.current = true;
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setError('Cho phép Engorace dùng micro để trò chuyện với Bác Turbo.');
        return;
      }
      if (!visibleRef.current) return;
      Speech.stop();
      setError(null);
      await AudioModule.setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await audioRecorder.prepareToRecordAsync();
      if (!visibleRef.current) {
        await AudioModule.setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        return;
      }
      audioRecorder.record();
      recordingVoiceRef.current = true;
      setRecordingVoice(true);
    } catch (voiceError) {
      setError(voiceError instanceof Error ? voiceError.message : 'Không thể bắt đầu ghi âm. Hãy thử lại nhé.');
      void AudioModule.setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch((modeError: unknown) => {
        console.warn('Could not restore audio mode after recording failed:', modeError);
      });
    } finally {
      startingVoiceRef.current = false;
    }
  }

  async function refreshChats() {
    try {
      setChats((await listAiChats()).filter((chat) => chat.topic === 'STUDY_COACH'));
    } catch (loadError) {
      setHistoryError(loadError instanceof Error ? loadError.message : 'Không thể tải lịch sử hội thoại.');
    }
  }

  async function openChat(chat: AiChat) {
    setHistoryError(null);
    const opening = selectChat(selectionRef.current.chatId);
    try {
      const [data, feedback] = await Promise.all([getAiChat(chat.id), getAiFeedback(chat.id)]);
      if (selectionRef.current !== opening) return;
      selectChat(chat.id);
      setBubbles(toBubbles(data.messages, feedback));
      setView('chat');
    } catch (loadError) {
      setHistoryError(loadError instanceof Error ? loadError.message : 'Không thể mở hội thoại này.');
    }
  }

  async function removeChat(chatId: number) {
    setHistoryError(null);
    try {
      await deleteAiChat(chatId);
      setChats((current) => current.filter((chat) => chat.id !== chatId));
      if (selectionRef.current.chatId === chatId) {
        selectChat(null);
        setBubbles([]);
      }
    } catch (deleteError) {
      setHistoryError(deleteError instanceof Error ? deleteError.message : 'Không thể xóa hội thoại.');
    }
  }

  function newChat() {
    selectChat(null);
    setBubbles([]);
    setInput('');
    setError(null);
    setView('chat');
  }

  function openDestination(destination: AiDestination | null) {
    if (!destination) return;
    const navigate = () => {
      closeBuddy();
      const { href } = destination;
      if (destination.push) router.push(href);
      else if (typeof href === 'object' && (href.pathname === '/(tabs)' || href.pathname === '/(tabs)/talk')) {
        router.navigate({ pathname: href.pathname, params: { ...href.params, buddyRequest: String(Date.now()) } });
      } else router.navigate(href);
    };

    if ((route.includes('arena') || route.includes('battle')) && destination.href === '/(tabs)/arena') {
      closeBuddy();
      return;
    }
    if (!interceptArenaNavigation(navigate)) navigate();
  }

  const isLeftSide = position.x < width / 2;
  const breatheStyle = {
    transform: [{
      translateY: breathe.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }),
    }],
  };

  if (!token) return null;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {!visible ? (
        <View
          {...panResponder.panHandlers}
          style={[styles.launcher, { left: position.x, top: position.y }]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Gọi Bác Turbo"
            onPress={openBuddy}
            style={styles.launcherHitArea}
          >
            <Animated.View style={[styles.launcherCarWrap, breatheStyle]}>
              <Image
                accessible={false}
                source={require('../assets/images/logo.png')}
                style={styles.launcherCar}
                resizeMode="contain"
              />
            </Animated.View>
            <View pointerEvents="none" style={[styles.hintBubble, isLeftSide ? styles.hintOnRight : styles.hintOnLeft]}>
              <Text numberOfLines={1} style={styles.hintText}>{HINTS[hintIndex]}</Text>
            </View>
            <View pointerEvents="none" style={styles.launcherShadow} />
          </Pressable>
        </View>
      ) : null}

      <Modal
        animationType="fade"
        onRequestClose={closeBuddy}
        statusBarTranslucent
        transparent
        visible={visible}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.modalRoot, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 12) + 8 }]}
        >
          <Pressable accessibilityLabel="Đóng Bác Turbo" onPress={closeBuddy} style={styles.scrim} />
          <View style={[styles.panel, panelBackground, { height: panelHeight, maxHeight: panelHeight }]}>
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
              <Image source={require('../assets/images/logo.png')} style={styles.headerCar} resizeMode="contain" />
              <View style={styles.headerCopy}>
                <Text style={[styles.title, { color: colors.text }]}>Bác Turbo</Text>
                <Text style={[styles.subtitle, { color: colors.textMuted }]}>Hỏi đáp và luyện tập cùng bạn</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Đóng" onPress={closeBuddy} style={styles.closeButton}>
                <Text style={[styles.closeText, { color: colors.textMuted }]}>×</Text>
              </Pressable>
            </View>

            <View style={[styles.tabs, { borderBottomColor: colors.border }]}>
              {([
                ['chat', 'Tán gẫu', '◉'],
                ['plan', 'Kế hoạch', '☷'],
                ['history', 'Chuyện cũ', '◷'],
              ] as const).map(([id, label, icon]) => (
                <Pressable
                  accessibilityRole="tab"
                  accessibilityState={{ selected: view === id }}
                  key={id}
                  onPress={() => setView(id)}
                  style={[styles.tab, view === id && { backgroundColor: dark ? '#233542' : '#E5F5F9' }]}
                >
                  <Text style={[styles.tabText, { color: view === id ? colors.tint : colors.textMuted }]}>
                    {icon}  {label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {view === 'chat' ? (
              <View style={styles.body}>
                <ScrollView
                  ref={threadRef}
                  contentContainerStyle={styles.thread}
                  keyboardShouldPersistTaps="handled"
                  onScroll={({ nativeEvent }) => {
                    const { contentSize, contentOffset, layoutMeasurement } = nativeEvent;
                    followReply.current = contentSize.height - contentOffset.y - layoutMeasurement.height < 56;
                  }}
                  scrollEventThrottle={32}
                  onContentSizeChange={() => {
                    if (followReply.current) threadRef.current?.scrollToEnd({ animated: !draftText });
                  }}
                >
                  {bubbles.length === 0 && !sending ? (
                    <View style={styles.empty}>
                      <Image source={require('../assets/images/logo.png')} style={styles.emptyCar} resizeMode="contain" />
                      <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                        Ê! Mình là chú xe chở sách đây. Hỏi mình học gì trước, học kiểu gì, hay nhờ giảng lại chủ đề bạn đang bí nha.
                      </Text>
                    </View>
                  ) : null}
                  {threadBubbles.map((bubble) => (
                    <View
                      key={bubble.id}
                      accessibilityElementsHidden={bubble.id === 'draft'}
                      importantForAccessibility={bubble.id === 'draft' ? 'no-hide-descendants' : undefined}
                      style={[styles.turn, bubble.role === 'USER' ? styles.userTurn : styles.aiTurn]}
                    >
                      {bubble.role === 'AI' ? (
                        <Image source={require('../assets/images/logo.png')} style={styles.turnCar} resizeMode="contain" />
                      ) : null}
                      <View style={[
                        styles.messageBubble,
                        bubble.role === 'USER'
                          ? { backgroundColor: colors.tint, borderColor: colors.tint }
                          : [panelBackground, styles.aiMessage],
                      ]}>
                        <Text style={[styles.messageText, { color: bubble.role === 'USER' ? '#FFFFFF' : colors.text }]}>
                          {bubble.content}
                        </Text>
                        {bubble.feedback?.length ? (
                          <View style={[styles.feedback, { borderTopColor: colors.border }]}>
                            <Text style={[styles.feedbackTitle, { color: colors.tint }]}>Mình sửa giúp nè</Text>
                            {bubble.feedback.map((item, index) => (
                              <View key={`${bubble.id}-feedback-${index}`} style={styles.feedbackItem}>
                                <Text style={[styles.feedbackLine, { color: colors.textMuted }]}>
                                  {item.original_text} → <Text style={{ color: colors.text, fontWeight: '800' }}>{item.corrected_text}</Text>
                                </Text>
                                <Text style={[styles.feedbackLine, { color: colors.textMuted }]}>
                                  {feedbackLabel(item.type)} · {item.explanation}
                                </Text>
                              </View>
                            ))}
                          </View>
                        ) : null}
                        {bubble.actions?.length ? (
                          <View style={styles.messageDestinations}>
                            {bubble.actions.slice(0, 3).map((action, index) => {
                              const destination = aiDestination(action);
                              return destination ? (
                                <Pressable
                                  key={index}
                                  accessibilityRole="button"
                                  onPress={() => openDestination(destination)}
                                  style={[styles.destinationButton, { borderColor: colors.border, backgroundColor: colors.background }]}
                                >
                                  <Text style={[styles.destinationLabel, { color: colors.text }]}>{destination.label}</Text>
                                </Pressable>
                              ) : null;
                            })}
                          </View>
                        ) : null}
                      </View>
                    </View>
                  ))}
                  {sending && !draftText ? (
                    <View style={[styles.typing, panelBackground]}>
                      <ActivityIndicator size="small" color={colors.tint} />
                      <Text accessibilityLiveRegion="polite" style={[styles.typingText, { color: colors.textMuted }]}>Đang nghĩ…</Text>
                    </View>
                  ) : null}
                </ScrollView>

                {error ? (
                  <View style={[styles.errorBox, { backgroundColor: dark ? '#351C1C' : '#FFF1F0' }]}>
                    <Text accessibilityRole="alert" style={[styles.errorText, { color: dark ? '#FF9A93' : '#A52E3C' }]}>{error}</Text>
                    <Pressable accessibilityLabel="Đóng thông báo lỗi" onPress={() => setError(null)}>
                      <Text style={[styles.dismissError, { color: colors.textMuted }]}>×</Text>
                    </Pressable>
                  </View>
                ) : null}

                <ScrollView
                  horizontal
                  style={styles.quickActionRail}
                  contentContainerStyle={styles.quickActions}
                  showsHorizontalScrollIndicator={false}
                >
                  {actions.map((action) => (
                    <Pressable
                      accessibilityRole="button"
                      disabled={sending}
                      key={action.key}
                      onPress={() => void send(action.prompt, action.intent)}
                      style={[styles.quickChip, { backgroundColor: dark ? '#162B36' : '#E9F8FC', borderColor: colors.border }]}
                    >
                      <Text style={[styles.quickText, { color: colors.tint }]}>{action.label}</Text>
                    </Pressable>
                  ))}
                </ScrollView>

                <View style={[styles.composerWrap, { borderTopColor: colors.border }]}>
                  {recordingVoice || transcribingVoice ? (
                    <Text style={[styles.voiceStatus, { color: recordingVoice ? '#D94F4F' : colors.tint }]}>
                      {recordingVoice ? 'Đang nghe · chạm mic để gửi' : 'Đang nhận diện giọng nói…'}
                    </Text>
                  ) : null}
                  <View style={[styles.composer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <TextInput
                      accessibilityLabel="Kể mình nghe bạn đang thắc mắc gì"
                      editable={!sending && !recordingVoice && !transcribingVoice}
                      maxLength={2000}
                      onChangeText={setInput}
                      onSubmitEditing={() => void send(input)}
                      placeholder="Kể mình nghe bạn đang thắc mắc gì…"
                      placeholderTextColor={colors.textMuted}
                      returnKeyType="send"
                      style={[styles.input, { color: colors.text }]}
                      value={input}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={recordingVoice ? 'Dừng và gửi giọng nói' : 'Ghi âm câu hỏi'}
                      accessibilityState={{ busy: transcribingVoice, selected: recordingVoice }}
                      disabled={sending || (transcribingVoice && !recordingVoice)}
                      onPress={() => void toggleVoiceCapture()}
                      style={[
                        styles.voiceButton,
                        {
                          backgroundColor: recordingVoice ? '#D94F4F' : dark ? '#162B36' : '#E9F8FC',
                          opacity: sending || (transcribingVoice && !recordingVoice) ? 0.45 : 1,
                        },
                      ]}
                    >
                      {transcribingVoice ? (
                        <ActivityIndicator size="small" color={colors.tint} />
                      ) : (
                        <Ionicons
                          color={recordingVoice ? '#FFFFFF' : colors.tint}
                          name={recordingVoice ? 'stop' : 'mic'}
                          size={18}
                        />
                      )}
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Gửi tin nhắn"
                      disabled={!input.trim() || sending}
                      onPress={() => void send(input)}
                      style={[styles.sendButton, { backgroundColor: colors.tint, opacity: !input.trim() || sending ? 0.45 : 1 }]}
                    >
                      <Text style={styles.sendText}>➤</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : null}

            {view === 'plan' ? (
              <ScrollView contentContainerStyle={styles.planBody}>
                <Text style={[styles.planTitle, { color: colors.text }]}>3 việc nho nhỏ thôi!</Text>
                {plan ? (
                  <>
                    <Text style={[styles.planLead, { color: colors.textMuted }]}>
                      Bạn đã hoàn thành {plan.snapshot.completedLessons}/{plan.snapshot.totalLessons} bài học.
                    </Text>
                    <View style={[styles.planNote, softBackground]}>
                      <Image source={require('../assets/images/logo.png')} style={styles.planCar} resizeMode="contain" />
                      <Text style={[styles.planNoteText, { color: colors.text }]}>
                        <Text style={{ color: colors.tint, fontWeight: '900' }}>
                          {plan.aiNote ? 'Bác Turbo gợi ý:' : 'Kế hoạch theo tiến độ của bạn:'}
                        </Text>
                        {plan.aiNote ? ` ${plan.aiNote}` : ''}
                      </Text>
                    </View>
                  </>
                ) : null}
                {planLoading && !plan ? (
                  <View style={styles.planLoading}>
                    <ActivityIndicator color={colors.tint} />
                    <Text style={[styles.planLead, { color: colors.textMuted }]}>Đang lật sổ…</Text>
                  </View>
                ) : null}
                {planError ? (
                  <View style={[styles.errorBox, { backgroundColor: dark ? '#351C1C' : '#FFF1F0' }]}>
                    <Text accessibilityRole="alert" style={[styles.errorText, { color: dark ? '#FF9A93' : '#A52E3C' }]}>{planError}</Text>
                    <Pressable accessibilityRole="button" onPress={() => void loadPlan()}>
                      <Text style={[styles.retryText, { color: colors.tint }]}>Thử lại nha</Text>
                    </Pressable>
                  </View>
                ) : null}
                {plan?.steps.map((step, index) => (
                  <View key={step.id} style={[styles.planStep, { borderBottomColor: colors.border }]}>
                    <View style={[styles.stepIndex, { backgroundColor: dark ? '#1A3B47' : '#E1F7FC' }]}>
                      <Text style={[styles.stepIndexText, { color: colors.tint }]}>{String(index + 1).padStart(2, '0')}</Text>
                    </View>
                    <View style={styles.stepCopy}>
                      <Text style={[styles.stepTitle, { color: colors.text }]}>{step.title}</Text>
                      <Text style={[styles.stepReason, { color: colors.textMuted }]}>{step.reason}</Text>
                      <Text style={[styles.stepMinutes, { color: colors.tint }]}>{step.minutes} phút</Text>
                      <Pressable accessibilityRole="button" onPress={() => openDestination(planDestination(step))} style={styles.stepAction}>
                        <Text style={[styles.stepActionText, { color: colors.tint }]}>Làm ngay  ›</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
                <View style={styles.planFooter}>
                  <Pressable accessibilityRole="button" disabled={planLoading} onPress={() => void loadPlan()}>
                    <Text style={[styles.footerAction, { color: colors.tint }]}>
                      {planLoading ? 'Đang lật sổ…' : '↻  Lật lại sổ'}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setView('chat');
                      void send('Hôm nay mình nên học gì trước, học như thế nào, và mỗi việc tốn bao lâu?', 'plan');
                    }}
                  >
                    <Text style={[styles.footerAction, { color: colors.tint }]}>Hỏi mình thêm</Text>
                  </Pressable>
                </View>
              </ScrollView>
            ) : null}

            {view === 'history' ? (
              <View style={styles.historyBody}>
                {historyError ? (
                  <Text accessibilityRole="alert" style={[styles.errorText, { color: dark ? '#FF9A93' : '#A52E3C' }]}>{historyError}</Text>
                ) : null}
                <ScrollView style={styles.historyList}>
                  {chats.map((chat) => (
                    <View key={chat.id} style={[styles.historyItem, { borderBottomColor: colors.border }]}>
                      <Pressable accessibilityRole="button" onPress={() => void openChat(chat)} style={styles.historyOpen}>
                        <Text style={[styles.historyDate, { color: colors.textMuted }]}>{formatDate(chat.updated_at)}</Text>
                        <Text numberOfLines={1} style={[styles.historyTitle, { color: chat.id === activeChatId ? colors.tint : colors.text }]}>
                          {chat.title || 'Bác Turbo'}
                        </Text>
                        <Text numberOfLines={1} style={[styles.historyPreview, { color: colors.textMuted }]}>
                          {chat.last_message || 'Chưa tán câu nào, bắt đầu nha?'}
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Xóa câu chuyện này"
                        onPress={() => void removeChat(chat.id)}
                        style={styles.deleteButton}
                      >
                        <Text style={[styles.deleteText, { color: dark ? '#FF9A93' : '#A52E3C' }]}>Xóa</Text>
                      </Pressable>
                    </View>
                  ))}
                  {chats.length === 0 ? (
                    <Text style={[styles.planLead, { color: colors.textMuted }]}>Chưa tán câu nào, bắt đầu nha?</Text>
                  ) : null}
                </ScrollView>
                <Pressable accessibilityRole="button" onPress={newChat} style={styles.newChat}>
                  <Text style={[styles.footerAction, { color: colors.tint }]}>◷  Chuyện mới</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  launcher: {
    position: 'absolute',
    width: LAUNCHER_SIZE,
    height: LAUNCHER_SIZE,
    zIndex: 70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  launcherHitArea: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  launcherCarWrap: { width: 76, height: 76 },
  launcherCar: { width: '100%', height: '100%' },
  launcherShadow: {
    position: 'absolute',
    bottom: 1,
    left: 18,
    width: 46,
    height: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.16)',
  },
  hintBubble: {
    position: 'absolute',
    top: 3,
    maxWidth: 190,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 17,
    backgroundColor: '#10232E',
    elevation: 5,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 7,
  },
  hintOnLeft: { right: 62 },
  hintOnRight: { left: 62 },
  hintText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  modalRoot: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 10 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(5, 18, 27, 0.42)' },
  panel: {
    width: '100%',
    maxWidth: 480,
    minHeight: 420,
    alignSelf: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: 24,
    shadowColor: '#00131C',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 16,
  },
  header: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  headerCar: { width: 54, height: 54 },
  headerCopy: { flex: 1, gap: 3 },
  title: { fontSize: 21, fontStyle: 'italic', fontWeight: '800' },
  subtitle: { fontSize: 11 },
  closeButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  closeText: { fontSize: 28, lineHeight: 32, fontWeight: '400' },
  tabs: { flexDirection: 'row', gap: 5, paddingHorizontal: 12, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 20, paddingHorizontal: 3 },
  tabText: { fontSize: 11, fontWeight: '800' },
  body: { flex: 1, minHeight: 0 },
  thread: { flexGrow: 1, gap: 12, paddingHorizontal: 14, paddingVertical: 14 },
  empty: { gap: 8, paddingVertical: 8 },
  emptyCar: { width: 62, height: 62 },
  emptyText: { maxWidth: '92%', fontSize: 12, lineHeight: 19 },
  turn: { flexDirection: 'row', alignItems: 'flex-end', gap: 7, maxWidth: '100%' },
  aiTurn: { alignSelf: 'flex-start' },
  userTurn: { alignSelf: 'flex-end' },
  turnCar: { width: 30, height: 30, marginBottom: 2 },
  messageBubble: { maxWidth: '88%', paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderRadius: 17 },
  aiMessage: { borderBottomLeftRadius: 4 },
  messageText: { fontSize: 12.5, lineHeight: 19 },
  feedback: { gap: 6, marginTop: 10, paddingTop: 9, borderTopWidth: StyleSheet.hairlineWidth },
  feedbackTitle: { fontSize: 10, fontWeight: '900' },
  feedbackItem: { gap: 2 },
  feedbackLine: { fontSize: 10.5, lineHeight: 16 },
  messageDestinations: { gap: 6, marginTop: 8 },
  destinationButton: { minHeight: 44, justifyContent: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
  destinationLabel: { fontSize: 12, fontWeight: '700', lineHeight: 17 },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', marginHorizontal: 14, marginBottom: 8, padding: 9, borderWidth: 1, borderRadius: 14 },
  typingText: { fontSize: 11 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 12, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10 },
  errorText: { flex: 1, fontSize: 11, lineHeight: 16 },
  dismissError: { fontSize: 20, paddingHorizontal: 3 },
  quickActionRail: { flexGrow: 0, flexShrink: 0 },
  quickActions: { alignItems: 'center', gap: 7, paddingHorizontal: 12, paddingVertical: 9 },
  quickChip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 11, paddingVertical: 7, borderWidth: 1, borderRadius: 22 },
  quickText: { fontSize: 10.5, fontWeight: '800' },
  composerWrap: { paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  composer: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 13, paddingRight: 5, borderWidth: 1, borderRadius: 24 },
  voiceStatus: { alignSelf: 'center', marginBottom: 8, fontSize: 11, fontWeight: '700' },
  input: { flex: 1, maxHeight: 78, paddingVertical: 8, fontSize: 13 },
  voiceButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
  sendButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
  sendText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  planBody: { paddingHorizontal: 16, paddingVertical: 14, paddingBottom: 20 },
  planTitle: { fontSize: 21, fontStyle: 'italic', fontWeight: '800' },
  planLead: { marginTop: 5, fontSize: 11.5, lineHeight: 18 },
  planLoading: { alignItems: 'center', gap: 9, paddingVertical: 24 },
  planNote: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, padding: 11, borderRadius: 15 },
  planCar: { width: 42, height: 42 },
  planNoteText: { flex: 1, fontSize: 11, lineHeight: 17 },
  planStep: { flexDirection: 'row', gap: 10, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  stepIndex: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 11 },
  stepIndexText: { fontSize: 12, fontWeight: '900' },
  stepCopy: { flex: 1, gap: 4 },
  stepTitle: { fontSize: 12, lineHeight: 17, fontWeight: '800' },
  stepReason: { fontSize: 10.5, lineHeight: 16 },
  stepMinutes: { fontSize: 10, fontWeight: '800' },
  stepAction: { alignSelf: 'flex-start', paddingTop: 4 },
  stepActionText: { fontSize: 11, fontWeight: '900' },
  planFooter: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingTop: 14 },
  footerAction: { fontSize: 11, fontWeight: '800' },
  retryText: { fontSize: 11, fontWeight: '900' },
  historyBody: { flex: 1, paddingHorizontal: 15, paddingVertical: 12 },
  historyList: { flex: 1 },
  historyItem: { flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  historyOpen: { flex: 1, minWidth: 0, gap: 3, paddingVertical: 10 },
  historyDate: { fontSize: 9.5, fontWeight: '700' },
  historyTitle: { fontSize: 12, fontWeight: '800' },
  historyPreview: { fontSize: 10.5 },
  deleteButton: { paddingHorizontal: 6, paddingVertical: 8 },
  deleteText: { fontSize: 10.5, fontWeight: '800' },
  newChat: { alignSelf: 'flex-start', paddingTop: 12 },
});

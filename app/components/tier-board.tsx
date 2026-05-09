"use client";

import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  CheckCircle2,
  Download,
  Edit3,
  GripVertical,
  Languages,
  LogIn,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Wifi,
  Trash2,
  Users,
  Volume2,
} from "lucide-react";
import {
  CSSProperties,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  BoardState,
  TierDefinition,
  TierId,
  TierItem,
  useTierStore,
} from "../lib/tier-store";
import { ThemeToggle } from "./theme-toggle";

type Language = "ar" | "en";

type Participant = {
  id: string;
  name: string;
  voiceEnabled: boolean;
  lastSeen: number;
};

type ChatMessage = {
  id: string;
  userId: string;
  name: string;
  body: string;
  createdAt: number;
};

type StoredUser = {
  id: string;
  name: string;
};

type RoomEvent =
  | { type: "presence"; participant: Participant }
  | { type: "leave"; userId: string }
  | { type: "message"; message: ChatMessage }
  | { type: "move"; itemId: string; tierId: TierId }
  | { type: "reset" }
  | { type: "board-state"; board: BoardState }
  | { type: "sync-request"; fromUserId: string }
  | {
      type: "sync-state";
      toUserId: string;
      board: BoardState;
      messages: ChatMessage[];
    };

const roomId = "CATL-4821";
const channelName = `catl-room-${roomId}`;
const roomApiPath = `/api/rooms/${roomId}`;
const emptyUserSnapshot = JSON.stringify({ id: "", name: "" } satisfies StoredUser);
const defaultLanguageSnapshot = "ar";
const tierColors = [
  "bg-rose-500",
  "bg-orange-400",
  "bg-amber-300",
  "bg-emerald-400",
  "bg-sky-400",
  "bg-violet-400",
  "bg-zinc-400",
  "bg-pink-400",
];
const accentColors = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#06b6d4",
  "#8b5cf6",
  "#ec4899",
  "#64748b",
];

const copy = {
  ar: {
    appName: "قائمة الترتيب الجماعية",
    language: "English",
    room: "الغرفة",
    topic: "الموضوع",
    roomName: "اسم الغرفة",
    topicPlaceholder: "مثلاً: أفضل ألعاب بلايستيشن",
    roomPlaceholder: "مثلاً: غرفة الشباب",
    saveRoom: "تطبيق",
    reset: "إعادة",
    saveSnapshot: "حفظ النتيجة",
    settings: "إعدادات الغرفة",
    addItem: "إضافة عنصر",
    itemName: "اسم العنصر",
    itemType: "نوعه",
    itemNamePlaceholder: "مثلاً: Interstellar",
    itemTypePlaceholder: "فيلم، لعبة، مطعم...",
    add: "إضافة",
    suggest: "اقتراح حسب الموضوع",
    tiers: "التصنيفات",
    tierName: "اسم التصنيف",
    addTier: "إضافة تصنيف",
    removeTier: "حذف التصنيف",
    pool: "العناصر غير المرتبة",
    itemCount: "عنصر",
    emptyTier: "اسحب العناصر إلى هنا",
    emptyPool: "تم ترتيب كل العناصر",
    joinTitle: "ادخل باسمك",
    joinBody: "سيظهر اسمك للموجودين، وستتزامن الدردشة والترتيب بين نوافذ المتصفح.",
    userName: "اسم المستخدم",
    userNamePlaceholder: "مثلاً: أحمد",
    join: "دخول الغرفة",
    participants: "الموجودون الآن",
    you: "أنت",
    voiceOn: "الصوت مفعل",
    voiceOff: "الصوت مغلق",
    chat: "دردشة الغرفة",
    noMessages: "لا توجد رسائل بعد. اكتب أول رسالة في الغرفة.",
    messagePlaceholder: "اكتب رسالة",
    send: "إرسال الرسالة",
  },
  en: {
    appName: "Chat App Tier List",
    language: "العربية",
    room: "Room",
    topic: "Topic",
    roomName: "Room name",
    topicPlaceholder: "Example: best PlayStation games",
    roomPlaceholder: "Example: Friday crew",
    saveRoom: "Apply",
    reset: "Reset",
    saveSnapshot: "Save Snapshot",
    settings: "Room Settings",
    addItem: "Add Item",
    itemName: "Item name",
    itemType: "Type",
    itemNamePlaceholder: "Example: Interstellar",
    itemTypePlaceholder: "Movie, game, restaurant...",
    add: "Add",
    suggest: "Suggest from topic",
    tiers: "Tiers",
    tierName: "Tier name",
    addTier: "Add tier",
    removeTier: "Remove tier",
    pool: "Unranked Items",
    itemCount: "items",
    emptyTier: "Drop items here",
    emptyPool: "All items are ranked",
    joinTitle: "Enter your name",
    joinBody: "Your name appears to the room, and chat plus rankings sync between browser windows.",
    userName: "User name",
    userNamePlaceholder: "Example: Ahmed",
    join: "Join room",
    participants: "Online now",
    you: "you",
    voiceOn: "Voice on",
    voiceOff: "Voice off",
    chat: "Room Chat",
    noMessages: "No messages yet. Write the first room message.",
    messagePlaceholder: "Write a message",
    send: "Send message",
  },
} satisfies Record<Language, Record<string, string>>;

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
    .replace(/^-|-$/g, "");
}

function getUserSnapshot() {
  if (typeof window === "undefined") {
    return emptyUserSnapshot;
  }

  return window.localStorage.getItem("catl-user") ?? emptyUserSnapshot;
}

function getLanguageSnapshot() {
  if (typeof window === "undefined") {
    return defaultLanguageSnapshot;
  }

  return window.localStorage.getItem("catl-language") ?? defaultLanguageSnapshot;
}

function subscribeToUserStore(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("catl-user-change", onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("catl-user-change", onStoreChange);
  };
}

function subscribeToLanguageStore(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("catl-language-change", onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("catl-language-change", onStoreChange);
  };
}

function makeItem(title: string, subtitle: string, index = 0): TierItem {
  const accent = accentColors[index % accentColors.length];
  const second = accentColors[(index + 3) % accentColors.length];

  return {
    id: `${slugify(title) || "item"}-${createId()}`,
    title,
    subtitle,
    accent,
    image: `linear-gradient(135deg, ${accent}, ${second} 58%, #f8fafc)`,
  };
}

function getSuggestions(topic: string, language: Language) {
  const value = topic.toLowerCase();
  const packs = [
    {
      keys: ["movie", "film", "افلام", "أفلام", "فيلم", "سينما"],
      label: language === "ar" ? "فيلم" : "Movie",
      items: ["Interstellar", "Dune", "Arrival", "The Batman", "Parasite", "Inception"],
    },
    {
      keys: ["game", "games", "gaming", "لعبة", "العاب", "ألعاب"],
      label: language === "ar" ? "لعبة" : "Game",
      items: ["Elden Ring", "Hades", "Zelda", "God of War", "Minecraft", "Valorant"],
    },
    {
      keys: ["anime", "انمي", "أنمي"],
      label: language === "ar" ? "أنمي" : "Anime",
      items: ["Attack on Titan", "Death Note", "Jujutsu Kaisen", "One Piece", "Vinland Saga"],
    },
    {
      keys: ["food", "restaurant", "اكل", "أكل", "مطاعم", "مطعم"],
      label: language === "ar" ? "مطعم" : "Restaurant",
      items: ["Burger", "Pizza", "Sushi", "Shawarma", "Tacos", "Ramen"],
    },
    {
      keys: ["music", "song", "اغاني", "أغاني", "موسيقى"],
      label: language === "ar" ? "موسيقى" : "Music",
      items: ["Pop", "Rock", "Hip Hop", "Jazz", "Lo-fi", "Classical"],
    },
  ];

  const pack =
    packs.find((candidate) => candidate.keys.some((key) => value.includes(key))) ??
    {
      label: language === "ar" ? "اقتراح" : "Suggestion",
      items:
        language === "ar"
          ? ["الخيار الأول", "الخيار الثاني", "الخيار الثالث", "الخيار الرابع"]
          : ["First pick", "Second pick", "Third pick", "Fourth pick"],
    };

  return pack.items.map((item, index) => makeItem(item, pack.label, index));
}

function DraggableItem({
  item,
  language,
  onDelete,
  onEdit,
  muted = false,
}: {
  item: TierItem;
  language: Language;
  onDelete?: (itemId: string) => void;
  onEdit?: (item: TierItem) => void;
  muted?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: item.id });

  const style: CSSProperties = {
    transform: transform
      ? `translate3d(${transform.x}px, ${transform.y}px, 0)`
      : undefined,
    opacity: isDragging || muted ? 0.35 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group grid h-[84px] w-[160px] shrink-0 grid-cols-[56px_1fr] overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-700 dark:bg-[#1E1E1E] ${
        language === "ar" ? "text-right" : "text-left"
      }`}
    >
      <span
        aria-hidden
        className="h-full w-full"
        style={{ background: item.image }}
      />
      <span className="flex min-w-0 flex-col justify-between p-3">
        <span className="flex items-start justify-between gap-2">
          <button
            type="button"
            aria-label={language === "ar" ? "سحب العنصر" : "Drag item"}
            title={language === "ar" ? "سحب العنصر" : "Drag item"}
            className="mt-0.5 shrink-0 cursor-grab text-zinc-400 transition active:cursor-grabbing group-hover:text-zinc-700 dark:group-hover:text-zinc-200"
            {...listeners}
            {...attributes}
          >
            <GripVertical size={16} />
          </button>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              {item.title}
            </span>
            <span className="block text-xs text-zinc-500 dark:text-zinc-400">
              {item.subtitle}
            </span>
          </span>
        </span>
        <span
          className="h-1.5 w-10 rounded-full"
          style={{ backgroundColor: item.accent }}
        />
        {!muted ? (
          <span className="flex justify-end gap-1">
            <button
              type="button"
              aria-label={language === "ar" ? "تعديل العنصر" : "Edit item"}
              title={language === "ar" ? "تعديل العنصر" : "Edit item"}
              onClick={() => onEdit?.(item)}
              className="inline-flex size-6 items-center justify-center rounded-md text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              <Edit3 size={13} />
            </button>
            <button
              type="button"
              aria-label={language === "ar" ? "حذف العنصر" : "Delete item"}
              title={language === "ar" ? "حذف العنصر" : "Delete item"}
              onClick={() => onDelete?.(item.id)}
              className="inline-flex size-6 items-center justify-center rounded-md text-zinc-500 transition hover:bg-rose-50 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-rose-950/30 dark:hover:text-rose-300"
            >
              <Trash2 size={13} />
            </button>
          </span>
        ) : null}
      </span>
    </div>
  );
}

function DropZone({
  id,
  children,
  className = "",
}: {
  id: TierId;
  children: React.ReactNode;
  className?: string;
}) {
  const { isOver, setNodeRef } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={`${className} ${
        isOver ? "ring-2 ring-zinc-950 dark:ring-white" : ""
      }`}
    >
      {children}
    </div>
  );
}

function getBoardSnapshot(board: BoardState): BoardState {
  return {
    room: board.room,
    tiers: board.tiers,
    items: board.items,
    placements: board.placements,
  };
}

export function TierBoard() {
  const {
    room,
    tiers,
    items,
    placements,
    moveItem,
    setBoardState,
    updateRoom,
    addItem,
    addItems,
    updateItem,
    removeItem,
    addTier,
    updateTier,
    removeTier,
    resetBoard,
  } = useTierStore();
  const userSnapshot = useSyncExternalStore(
    subscribeToUserStore,
    getUserSnapshot,
    () => emptyUserSnapshot,
  );
  const languageSnapshot = useSyncExternalStore(
    subscribeToLanguageStore,
    getLanguageSnapshot,
    () => defaultLanguageSnapshot,
  );
  const language: Language = languageSnapshot === "en" ? "en" : "ar";
  const t = copy[language];
  const currentUser = useMemo(
    () => JSON.parse(userSnapshot) as StoredUser,
    [userSnapshot],
  );
  const [participants, setParticipants] = useState<Record<string, Participant>>(
    {},
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [nameInput, setNameInput] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const [roomNameInput, setRoomNameInput] = useState(room.name);
  const [topicInput, setTopicInput] = useState(room.topic);
  const [itemNameInput, setItemNameInput] = useState("");
  const [itemTypeInput, setItemTypeInput] = useState("");
  const [tierNameInput, setTierNameInput] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [lastSyncLabel, setLastSyncLabel] = useState("");
  const [saveNotice, setSaveNotice] = useState("");
  const channelRef = useRef<BroadcastChannel | null>(null);
  const boardRef = useRef(getBoardSnapshot({ room, tiers, items, placements }));
  const messagesRef = useRef(messages);
  const serverVersionRef = useRef(0);
  const sensors = useSensors(useSensor(PointerSensor));
  const activeItem = items.find((item) => item.id === activeId);
  const hasJoined = currentUser.name.trim().length > 0;
  const isRtl = language === "ar";

  const visibleParticipants = useMemo(() => {
    return Object.values(participants).sort((a, b) =>
      a.name.localeCompare(b.name, language),
    );
  }, [language, participants]);

  const grouped = useMemo(() => {
    const next: Record<TierId, TierItem[]> = { pool: [] };
    tiers.forEach((tier) => {
      next[tier.id] = [];
    });

    items.forEach((item) => {
      const target = placements[item.id];
      if (target && next[target]) {
        next[target].push(item);
      } else {
        next.pool.push(item);
      }
    });

    return next;
  }, [items, placements, tiers]);

  function formatItemCount(count: number) {
    if (language === "en") {
      return `${count} ${count === 1 ? "item" : "items"}`;
    }

    if (count === 0) {
      return "لا عناصر";
    }

    if (count === 1) {
      return "عنصر واحد";
    }

    if (count === 2) {
      return "عنصران";
    }

    if (count >= 3 && count <= 10) {
      return `${count} عناصر`;
    }

    return `${count} عنصر`;
  }

  function confirmAction(arMessage: string, enMessage: string) {
    return window.confirm(language === "ar" ? arMessage : enMessage);
  }

  const markSynced = useCallback(() => {
    setLastSyncLabel(
      new Intl.DateTimeFormat(language, {
        hour: "2-digit",
        minute: "2-digit",
      }).format(Date.now()),
    );
  }, [language]);

  const applyServerRoom = useCallback(
    (roomData: {
      version: number;
      board: BoardState | null;
      messages: ChatMessage[];
      participants: Record<string, Participant>;
    }) => {
      if (roomData.version <= serverVersionRef.current) {
        return;
      }

      serverVersionRef.current = roomData.version;

      if (roomData.board) {
        setBoardState(roomData.board);
        setRoomNameInput(roomData.board.room.name);
        setTopicInput(roomData.board.room.topic);
      }

      setMessages(roomData.messages);
      setParticipants(roomData.participants);
      setIsConnected(true);
      markSynced();
    },
    [markSynced, setBoardState],
  );

  const postServerRoom = useCallback(
    async (patch: {
      board?: BoardState;
      message?: ChatMessage;
      participant?: Participant;
      leaveUserId?: string;
    }) => {
      try {
        const response = await fetch(roomApiPath, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(patch),
        });

        if (!response.ok) {
          throw new Error("Room sync failed");
        }

        applyServerRoom(await response.json());
      } catch {
        setIsConnected(false);
      }
    },
    [applyServerRoom],
  );

  const fetchServerRoom = useCallback(async () => {
    try {
      const response = await fetch(roomApiPath, { cache: "no-store" });

      if (!response.ok) {
        throw new Error("Room fetch failed");
      }

      const roomData = await response.json();

      if (!roomData.board) {
        await postServerRoom({ board: boardRef.current });
        return;
      }

      applyServerRoom(roomData);
    } catch {
      setIsConnected(false);
    }
  }, [applyServerRoom, postServerRoom]);

  useEffect(() => {
    boardRef.current = getBoardSnapshot({ room, tiers, items, placements });
  }, [items, placements, room, tiers]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    if (!hasJoined) {
      return;
    }

    const channel = new BroadcastChannel(channelName);
    channelRef.current = channel;

    const publishPresence = () => {
      const now = Date.now();
      const participant: Participant = {
        id: currentUser.id,
        name: currentUser.name,
        voiceEnabled,
        lastSeen: now,
      };

      setParticipants((current) => ({
        ...Object.fromEntries(
          Object.entries(current).filter(
            ([, entry]) => now - entry.lastSeen < 12000,
          ),
        ),
        [participant.id]: participant,
      }));
      setIsConnected(true);
      markSynced();
      channel.postMessage({ type: "presence", participant } satisfies RoomEvent);
      void postServerRoom({ participant });
    };

    channel.onmessage = (event: MessageEvent<RoomEvent>) => {
      const data = event.data;

      if (data.type === "presence") {
        markSynced();
        setParticipants((current) => ({
          ...current,
          [data.participant.id]: data.participant,
        }));
      }

      if (data.type === "leave") {
        setParticipants((current) => {
          const next = { ...current };
          delete next[data.userId];
          return next;
        });
      }

      if (data.type === "message") {
        markSynced();
        setMessages((current) =>
          current.some((message) => message.id === data.message.id)
            ? current
            : [...current, data.message].slice(-80),
        );
      }

      if (data.type === "move") {
        markSynced();
        moveItem(data.itemId, data.tierId);
      }

      if (data.type === "reset") {
        markSynced();
        resetBoard();
      }

      if (data.type === "board-state") {
        markSynced();
        setBoardState(data.board);
        setRoomNameInput(data.board.room.name);
        setTopicInput(data.board.room.topic);
      }

      if (data.type === "sync-request" && data.fromUserId !== currentUser.id) {
        channel.postMessage({
          type: "sync-state",
          toUserId: data.fromUserId,
          board: boardRef.current,
          messages: messagesRef.current,
        } satisfies RoomEvent);
      }

      if (data.type === "sync-state" && data.toUserId === currentUser.id) {
        markSynced();
        setBoardState(data.board);
        setRoomNameInput(data.board.room.name);
        setTopicInput(data.board.room.topic);
        setMessages(data.messages);
      }
    };

    publishPresence();
    channel.postMessage({
      type: "sync-request",
      fromUserId: currentUser.id,
    } satisfies RoomEvent);

    const heartbeat = window.setInterval(publishPresence, 4000);

    return () => {
      window.clearInterval(heartbeat);
      channel.postMessage({ type: "leave", userId: currentUser.id });
      void postServerRoom({ leaveUserId: currentUser.id });
      channel.close();
      channelRef.current = null;
    };
  }, [
    currentUser.id,
    currentUser.name,
    hasJoined,
    markSynced,
    moveItem,
    postServerRoom,
    resetBoard,
    setBoardState,
    voiceEnabled,
  ]);

  useEffect(() => {
    if (!hasJoined) {
      return;
    }

    void fetchServerRoom();
    const polling = window.setInterval(() => {
      void fetchServerRoom();
    }, 1200);

    return () => {
      window.clearInterval(polling);
    };
  }, [fetchServerRoom, hasJoined]);

  function broadcastBoard(board?: BoardState) {
    const nextBoard = board ?? boardRef.current;

    channelRef.current?.postMessage({
      type: "board-state",
      board: nextBoard,
    } satisfies RoomEvent);
    void postServerRoom({ board: nextBoard });
    markSynced();
  }

  function exportResult() {
    const ranked = tiers.map((tier) => ({
      tier: tier.label,
      items: items.filter((item) => placements[item.id] === tier.id),
    }));
    const payload = {
      exportedAt: new Date().toISOString(),
      room,
      ranked,
      unranked: grouped.pool,
      participants: visibleParticipants.map((participant) => ({
        name: participant.name,
        voiceEnabled: participant.voiceEnabled,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${slugify(room.name) || "catl-result"}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setSaveNotice(language === "ar" ? "تم تصدير JSON" : "JSON exported");
  }

  function requestSync() {
    channelRef.current?.postMessage({
      type: "sync-request",
      fromUserId: currentUser.id,
    } satisfies RoomEvent);
    void fetchServerRoom();
    setSaveNotice(language === "ar" ? "تم طلب المزامنة" : "Sync requested");
    markSynced();
  }

  function editBoardItem(item: TierItem) {
    const title = window.prompt(
      language === "ar" ? "عنوان العنصر" : "Item title",
      item.title,
    );

    if (title === null) {
      return;
    }

    const subtitle = window.prompt(
      language === "ar" ? "نوع العنصر" : "Item type",
      item.subtitle,
    );

    if (subtitle === null) {
      return;
    }

    const nextItem = {
      ...item,
      title: title.trim() || item.title,
      subtitle: subtitle.trim() || item.subtitle,
    };
    const nextItems = items.map((entry) =>
      entry.id === item.id ? nextItem : entry,
    );

    updateItem(item.id, {
      title: nextItem.title,
      subtitle: nextItem.subtitle,
    });
    broadcastBoard({ ...boardRef.current, items: nextItems });
  }

  function deleteBoardItem(itemId: string) {
    if (
      !confirmAction(
        "هل تريد حذف هذا العنصر من اللوحة؟",
        "Delete this item from the board?",
      )
    ) {
      return;
    }

    const nextPlacements = { ...placements };
    delete nextPlacements[itemId];
    const nextItems = items.filter((item) => item.id !== itemId);

    removeItem(itemId);
    broadcastBoard({
      ...boardRef.current,
      items: nextItems,
      placements: nextPlacements,
    });
  }

  function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = nameInput.trim();
    if (!name) {
      return;
    }

    const user = { id: currentUser.id || createId(), name };
    window.localStorage.setItem("catl-user", JSON.stringify(user));
    window.dispatchEvent(new Event("catl-user-change"));
  }

  function toggleLanguage() {
    const nextLanguage: Language = language === "ar" ? "en" : "ar";
    window.localStorage.setItem("catl-language", nextLanguage);
    window.dispatchEvent(new Event("catl-language-change"));
  }

  function saveRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextRoom = {
      name: roomNameInput.trim() || room.name,
      topic: topicInput.trim() || room.topic,
    };
    const board = { ...boardRef.current, room: nextRoom };
    updateRoom(nextRoom);
    broadcastBoard(board);
  }

  function submitItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = itemNameInput.trim();

    if (!title) {
      return;
    }

    const item = makeItem(title, itemTypeInput.trim() || t.itemType, items.length);
    const board = {
      ...boardRef.current,
      items: [...items, item],
      placements: { ...placements, [item.id]: "pool" },
    };

    addItem(item);
    broadcastBoard(board);
    setItemNameInput("");
    setItemTypeInput("");
  }

  function addSuggestedItems() {
    const suggestions = getSuggestions(room.topic || topicInput, language);
    const existingTitles = new Set(items.map((item) => item.title.toLowerCase()));
    const uniqueSuggestions = suggestions.filter(
      (item) => !existingTitles.has(item.title.toLowerCase()),
    );

    if (uniqueSuggestions.length === 0) {
      return;
    }

    const nextPlacements = { ...placements };
    uniqueSuggestions.forEach((item) => {
      nextPlacements[item.id] = "pool";
    });

    const board = {
      ...boardRef.current,
      items: [...items, ...uniqueSuggestions],
      placements: nextPlacements,
    };

    addItems(uniqueSuggestions);
    broadcastBoard(board);
  }

  function submitTier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const label = tierNameInput.trim();

    if (!label) {
      return;
    }

    const tier: TierDefinition = {
      id: `${slugify(label) || "tier"}-${createId()}`,
      label,
      color: tierColors[tiers.length % tierColors.length],
    };
    const board = { ...boardRef.current, tiers: [...tiers, tier] };

    addTier(tier);
    broadcastBoard(board);
    setTierNameInput("");
  }

  function renameTier(tierId: TierId, label: string) {
    const nextTiers = tiers.map((tier) =>
      tier.id === tierId ? { ...tier, label } : tier,
    );

    updateTier(tierId, label);
    broadcastBoard({ ...boardRef.current, tiers: nextTiers });
  }

  function deleteTier(tierId: TierId) {
    if (
      !confirmAction(
        "سيتم حذف التصنيف وإرجاع عناصره إلى العناصر غير المرتبة. هل تريد المتابعة؟",
        "This will delete the tier and move its items back to the pool. Continue?",
      )
    ) {
      return;
    }

    const nextTiers = tiers.filter((tier) => tier.id !== tierId);
    const nextPlacements = Object.fromEntries(
      Object.entries(placements).map(([itemId, placement]) => [
        itemId,
        placement === tierId ? "pool" : placement,
      ]),
    );

    removeTier(tierId);
    broadcastBoard({
      ...boardRef.current,
      tiers: nextTiers,
      placements: nextPlacements,
    });
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    const targetTier = event.over?.id as TierId | undefined;
    const itemId = String(event.active.id);

    if (targetTier) {
      const nextPlacements = { ...placements, [itemId]: targetTier };

      moveItem(itemId, targetTier);
      channelRef.current?.postMessage({
        type: "move",
        itemId,
        tierId: targetTier,
      } satisfies RoomEvent);
      broadcastBoard({ ...boardRef.current, placements: nextPlacements });
    }

    setActiveId(null);
  }

  function handleReset() {
    if (
      !confirmAction(
        "هل تريد إعادة كل العناصر إلى العناصر غير المرتبة؟",
        "Reset all items back to the pool?",
      )
    ) {
      return;
    }

    const nextPlacements = Object.fromEntries(
      items.map((item) => [item.id, "pool" as TierId]),
    );

    resetBoard();
    channelRef.current?.postMessage({ type: "reset" } satisfies RoomEvent);
    broadcastBoard({ ...boardRef.current, placements: nextPlacements });
  }

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const body = messageInput.trim();
    if (!body || !hasJoined) {
      return;
    }

    const message: ChatMessage = {
      id: createId(),
      userId: currentUser.id,
      name: currentUser.name,
      body,
      createdAt: Date.now(),
    };

    setMessages((current) => [...current, message].slice(-80));
    channelRef.current?.postMessage({
      type: "message",
      message,
    } satisfies RoomEvent);
    void postServerRoom({ message });
    setMessageInput("");
  }

  if (!hasJoined) {
    return (
      <div
        dir={isRtl ? "rtl" : "ltr"}
        lang={language}
        className="min-h-screen bg-zinc-100 text-zinc-950 dark:bg-[#121212] dark:text-zinc-50"
      >
        <header className="border-b border-zinc-200 bg-white/90 px-4 py-3 dark:border-zinc-800 dark:bg-[#121212]/90">
          <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500 dark:text-zinc-400">
                CATL
              </p>
              <p className="text-lg font-semibold">{t.appName}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleLanguage}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#1E1E1E] dark:hover:bg-zinc-800"
              >
                <Languages size={16} />
                {t.language}
              </button>
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main className="grid min-h-[calc(100vh-65px)] place-items-center p-4">
          <form
            onSubmit={saveUser}
            className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-[#1E1E1E]"
          >
            <div className="mb-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500 dark:text-zinc-400">
                {t.room} {roomId}
              </p>
              <h1 className="mt-2 text-2xl font-semibold">{t.joinTitle}</h1>
              <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                {t.joinBody}
              </p>
            </div>
            <label className="text-sm font-medium" htmlFor="display-name">
              {t.userName}
            </label>
            <input
              id="display-name"
              value={nameInput}
              onChange={(event) => setNameInput(event.target.value)}
              placeholder={t.userNamePlaceholder}
              className="mt-2 h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#121212] dark:focus:border-white"
            />
            <button
              type="submit"
              className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <LogIn size={17} />
              {t.join}
            </button>
          </form>
        </main>
      </div>
    );
  }

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      lang={language}
      className="min-h-screen bg-zinc-100 text-zinc-950 dark:bg-[#121212] dark:text-zinc-50"
    >
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-[#121212]/90">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500 dark:text-zinc-400">
              CATL
            </p>
            <p className="text-lg font-semibold">{t.appName}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen((value) => !value)}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#1E1E1E] dark:hover:bg-zinc-800 xl:hidden"
            >
              <Menu size={16} />
              {language === "ar" ? "الإعدادات" : "Panel"}
            </button>
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#1E1E1E] dark:hover:bg-zinc-800"
            >
              <Languages size={16} />
              {t.language}
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="grid min-h-screen grid-cols-1 bg-zinc-100 text-zinc-950 dark:bg-[#121212] dark:text-zinc-50 xl:grid-cols-[1fr_380px]">
          <main className="flex min-w-0 flex-col gap-5 p-4 sm:p-6">
            <section className="flex flex-col gap-4 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-[#1E1E1E] lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500 dark:text-zinc-400">
                  {t.room} {roomId}
                </p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
                  {room.name}
                </h1>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  {t.topic}: {room.topic}
                </p>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
                  {language === "ar"
                    ? "اسحب العنصر من المقبض إلى التصنيف المناسب. زر حفظ النتيجة يصدّر ملف JSON على جهازك."
                    : "Drag each item by its handle into the right tier. Save Snapshot exports a JSON file to your device."}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 dark:border-zinc-700">
                    <Wifi size={14} className={isConnected ? "text-emerald-500" : ""} />
                    {isConnected
                      ? language === "ar"
                        ? "متصل محلياً"
                        : "Local sync on"
                      : language === "ar"
                        ? "بانتظار الاتصال"
                        : "Waiting for sync"}
                  </span>
                  {lastSyncLabel ? (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 dark:border-zinc-700">
                      <CheckCircle2 size={14} className="text-emerald-500" />
                      {language === "ar" ? "آخر مزامنة" : "Last sync"}:{" "}
                      {lastSyncLabel}
                    </span>
                  ) : null}
                  {saveNotice ? (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 dark:border-zinc-700">
                      <Download size={14} />
                      {saveNotice}
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#1E1E1E] dark:hover:bg-zinc-800"
                >
                  <RotateCcw size={16} />
                  {t.reset}
                </button>
                <button
                  type="button"
                  onClick={exportResult}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  <Save size={16} />
                  {t.saveSnapshot}
                </button>
              </div>
            </section>

            <section className="grid gap-3">
              {tiers.map((tier) => (
                <DropZone
                  key={tier.id}
                  id={tier.id}
                  className="grid min-h-[106px] grid-cols-1 overflow-hidden rounded-lg border border-zinc-300 bg-white transition dark:border-zinc-700 dark:bg-[#1E1E1E] sm:grid-cols-[96px_1fr]"
                >
                  <div
                    className={`${tier.color} flex min-h-16 items-center justify-center px-2 text-center text-2xl font-black text-zinc-950`}
                  >
                    {tier.label}
                  </div>
                  <div className="flex min-w-0 flex-wrap content-start gap-3 p-3">
                    {grouped[tier.id]?.length > 0 ? (
                      grouped[tier.id].map((item) => (
                        <DraggableItem
                          key={item.id}
                          item={item}
                          language={language}
                          onEdit={editBoardItem}
                          onDelete={deleteBoardItem}
                        />
                      ))
                    ) : (
                      <div className="flex min-h-[80px] items-center text-sm text-zinc-400">
                        {t.emptyTier}
                      </div>
                    )}
                  </div>
                </DropZone>
              ))}
            </section>

            <DropZone
              id="pool"
              className="rounded-lg border border-dashed border-zinc-300 bg-white p-4 transition dark:border-zinc-700 dark:bg-[#1E1E1E]"
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
                  {t.pool}
                </h2>
                <span className="text-sm text-zinc-500 dark:text-zinc-400">
                  {formatItemCount(grouped.pool.length)}
                </span>
              </div>
              <div className="flex min-h-[94px] gap-3 overflow-x-auto pb-1">
                {grouped.pool.length > 0 ? (
                  grouped.pool.map((item) => (
                    <DraggableItem
                      key={item.id}
                      item={item}
                      language={language}
                      onEdit={editBoardItem}
                      onDelete={deleteBoardItem}
                    />
                  ))
                ) : (
                  <div className="flex items-center text-sm text-zinc-400">
                    {t.emptyPool}
                  </div>
                )}
              </div>
            </DropZone>
          </main>

          <aside
            className={`border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#1E1E1E] xl:grid xl:border-t-0 xl:ltr:border-l xl:rtl:border-r ${
              sidebarOpen ? "grid" : "hidden"
            }`}
          >
            <div className="flex min-h-screen flex-col">
              <div className="space-y-4 border-b border-zinc-200 p-4 dark:border-zinc-800">
                <h2 className="text-sm font-semibold">{t.settings}</h2>
                <form onSubmit={saveRoom} className="grid gap-3">
                  <label className="grid gap-1 text-sm">
                    <span className="font-medium">{t.roomName}</span>
                    <input
                      value={roomNameInput}
                      onChange={(event) => setRoomNameInput(event.target.value)}
                      placeholder={t.roomPlaceholder}
                      className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none transition focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#121212] dark:focus:border-white"
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    <span className="font-medium">{t.topic}</span>
                    <input
                      value={topicInput}
                      onChange={(event) => setTopicInput(event.target.value)}
                      placeholder={t.topicPlaceholder}
                      className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none transition focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#121212] dark:focus:border-white"
                    />
                  </label>
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-zinc-950 px-3 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    <Save size={16} />
                    {t.saveRoom}
                  </button>
                </form>
              </div>

              <div className="space-y-4 border-b border-zinc-200 p-4 dark:border-zinc-800">
                <h2 className="text-sm font-semibold">{t.addItem}</h2>
                <form onSubmit={submitItem} className="grid gap-2">
                  <input
                    value={itemNameInput}
                    onChange={(event) => setItemNameInput(event.target.value)}
                    placeholder={t.itemNamePlaceholder}
                    className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none transition focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#121212] dark:focus:border-white"
                  />
                  <input
                    value={itemTypeInput}
                    onChange={(event) => setItemTypeInput(event.target.value)}
                    placeholder={t.itemTypePlaceholder}
                    className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none transition focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#121212] dark:focus:border-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="submit"
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-zinc-300 px-3 text-sm font-medium transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      <Plus size={16} />
                      {t.add}
                    </button>
                    <button
                      type="button"
                      onClick={addSuggestedItems}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-zinc-300 px-3 text-sm font-medium transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      <Sparkles size={16} />
                      {t.suggest}
                    </button>
                  </div>
                </form>
              </div>

              <div className="space-y-3 border-b border-zinc-200 p-4 dark:border-zinc-800">
                <h2 className="text-sm font-semibold">{t.tiers}</h2>
                <div className="grid gap-2">
                  {tiers.map((tier) => (
                    <div key={tier.id} className="flex items-center gap-2">
                      <span
                        className={`${tier.color} size-8 shrink-0 rounded-lg`}
                        aria-hidden
                      />
                      <input
                        value={tier.label}
                        aria-label={t.tierName}
                        onChange={(event) =>
                          renameTier(tier.id, event.target.value)
                        }
                        className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#121212] dark:focus:border-white"
                      />
                      <button
                        type="button"
                        aria-label={t.removeTier}
                        title={t.removeTier}
                        onClick={() => deleteTier(tier.id)}
                        className="inline-flex size-9 items-center justify-center rounded-lg border border-zinc-300 transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
                <form onSubmit={submitTier} className="flex gap-2">
                  <input
                    value={tierNameInput}
                    onChange={(event) => setTierNameInput(event.target.value)}
                    placeholder={t.tierName}
                    className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none transition focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#121212] dark:focus:border-white"
                  />
                  <button
                    type="submit"
                    aria-label={t.addTier}
                    title={t.addTier}
                    className="inline-flex size-10 items-center justify-center rounded-lg bg-zinc-950 text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    <Plus size={17} />
                  </button>
                </form>
              </div>

              <div className="border-b border-zinc-200 p-4 dark:border-zinc-800">
                <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Users size={18} />
                  {t.participants}
                </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={language === "ar" ? "طلب المزامنة" : "Request sync"}
                      title={language === "ar" ? "طلب المزامنة" : "Request sync"}
                      onClick={requestSync}
                      className="inline-flex size-9 items-center justify-center rounded-lg border border-zinc-300 transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      <Wifi size={17} />
                    </button>
                    <button
                      type="button"
                      aria-label={voiceEnabled ? t.voiceOn : t.voiceOff}
                      title={voiceEnabled ? t.voiceOn : t.voiceOff}
                      onClick={() => setVoiceEnabled((value) => !value)}
                      className="inline-flex size-9 items-center justify-center rounded-lg border border-zinc-300 transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    >
                      {voiceEnabled ? <Mic size={17} /> : <MicOff size={17} />}
                    </button>
                  </div>
                </div>
                <div className="mt-4 grid gap-2">
                  {visibleParticipants.map((participant) => (
                    <div
                      key={participant.id}
                      className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-700"
                    >
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-lg bg-zinc-950 text-sm font-bold text-white dark:bg-white dark:text-zinc-950">
                          {participant.name[0]}
                        </span>
                        <div>
                          <p className="text-sm font-medium">
                            {participant.name}
                            {participant.id === currentUser.id
                              ? ` (${t.you})`
                              : ""}
                          </p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            {participant.voiceEnabled ? t.voiceOn : t.voiceOff}
                          </p>
                        </div>
                      </div>
                      <Volume2
                        size={17}
                        className={
                          participant.voiceEnabled
                            ? "text-emerald-500"
                            : "text-zinc-300 dark:text-zinc-600"
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex min-h-[420px] flex-1 flex-col">
                <div className="flex items-center gap-2 border-b border-zinc-200 p-4 text-sm font-semibold dark:border-zinc-800">
                  <MessageSquare size={18} />
                  {t.chat}
                </div>
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {messages.length > 0 ? (
                    messages.map((message) => (
                      <div
                        key={message.id}
                        className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-[#121212]"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                            {message.name}
                          </p>
                          <time className="text-[11px] text-zinc-400">
                            {new Intl.DateTimeFormat(language, {
                              hour: "2-digit",
                              minute: "2-digit",
                            }).format(message.createdAt)}
                          </time>
                        </div>
                        <p className="mt-1 text-sm leading-6">{message.body}</p>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-lg border border-dashed border-zinc-300 p-4 text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
                      {t.noMessages}
                    </div>
                  )}
                </div>
                <form
                  onSubmit={sendMessage}
                  className="flex gap-2 border-t border-zinc-200 p-4 dark:border-zinc-800"
                >
                  <input
                    aria-label={t.messagePlaceholder}
                    value={messageInput}
                    onChange={(event) => setMessageInput(event.target.value)}
                    placeholder={t.messagePlaceholder}
                    className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none transition placeholder:text-zinc-400 focus:border-zinc-950 dark:border-zinc-700 dark:bg-[#121212] dark:focus:border-white"
                  />
                  <button
                    type="submit"
                    aria-label={t.send}
                    title={t.send}
                    className="inline-flex size-10 items-center justify-center rounded-lg bg-zinc-950 text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    <Send size={17} />
                  </button>
                </form>
              </div>
            </div>
          </aside>
        </div>

        <DragOverlay>
          {activeItem ? (
            <DraggableItem item={activeItem} language={language} muted />
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

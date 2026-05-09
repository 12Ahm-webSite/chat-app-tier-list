import { NextRequest, NextResponse } from "next/server";

type TierId = string;

type TierDefinition = {
  id: TierId;
  label: string;
  color: string;
};

type TierItem = {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  image: string;
};

type BoardState = {
  room: {
    name: string;
    topic: string;
  };
  tiers: TierDefinition[];
  items: TierItem[];
  placements: Record<string, TierId>;
};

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

type RoomRecord = {
  version: number;
  board: BoardState | null;
  messages: ChatMessage[];
  participants: Record<string, Participant>;
};

type RoomPatch = {
  board?: BoardState;
  message?: ChatMessage;
  participant?: Participant;
  leaveUserId?: string;
};

const rooms = new Map<string, RoomRecord>();

function getRoom(roomId: string) {
  const existing = rooms.get(roomId);

  if (existing) {
    return existing;
  }

  const room: RoomRecord = {
    version: 0,
    board: null,
    messages: [],
    participants: {},
  };

  rooms.set(roomId, room);
  return room;
}

function compactParticipants(participants: Record<string, Participant>) {
  const now = Date.now();

  return Object.fromEntries(
    Object.entries(participants).filter(
      ([, participant]) => now - participant.lastSeen < 15000,
    ),
  );
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await params;
  const room = getRoom(roomId);
  room.participants = compactParticipants(room.participants);

  return NextResponse.json(room);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await params;
  const room = getRoom(roomId);
  const patch = (await request.json()) as RoomPatch;
  let changed = false;

  if (patch.board) {
    room.board = patch.board;
    changed = true;
  }

  if (patch.message) {
    const exists = room.messages.some(
      (message) => message.id === patch.message?.id,
    );

    if (!exists) {
      room.messages = [...room.messages, patch.message].slice(-100);
      changed = true;
    }
  }

  if (patch.participant) {
    room.participants[patch.participant.id] = patch.participant;
    changed = true;
  }

  if (patch.leaveUserId) {
    delete room.participants[patch.leaveUserId];
    changed = true;
  }

  room.participants = compactParticipants(room.participants);

  if (changed) {
    room.version += 1;
  }

  return NextResponse.json(room);
}

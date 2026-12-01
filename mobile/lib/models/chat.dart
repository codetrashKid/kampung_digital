/// Saluran lingkungan atau grup warga (`GET /api/v1/chat/channels`).
class ChatChannel {
  const ChatChannel({
    required this.id,
    required this.kind,
    required this.name,
    required this.staffOnlyWrite,
    required this.unread,
    this.lastMessageAt,
    this.lastMessagePreview,
  });

  final String id;

  /// `saluran` atau `grup`.
  final String kind;
  final String name;
  final bool staffOnlyWrite;
  final int unread;
  final DateTime? lastMessageAt;
  final String? lastMessagePreview;

  bool get isGroup => kind == 'grup';

  factory ChatChannel.fromJson(Map<String, dynamic> j) => ChatChannel(
        id: j['id'] as String,
        kind: j['kind'] as String,
        name: j['name'] as String,
        staffOnlyWrite: j['staff_only_write'] as bool? ?? false,
        unread: (j['unread'] as num?)?.toInt() ?? 0,
        lastMessageAt: j['last_message_at'] == null ? null : DateTime.parse(j['last_message_at'] as String),
        lastMessagePreview: j['last_message_preview'] as String?,
      );
}

/// Satu pesan chat. Hanya nama pengirim yang dibawa (tanpa nomor HP/alamat).
class ChatMessage {
  const ChatMessage({
    required this.id,
    required this.seq,
    required this.senderName,
    required this.body,
    required this.createdAt,
    this.senderId,
  });

  final String id;

  /// Urutan global pesan; dipakai sebagai kursor polling (`after`) dan pemuatan lama (`before`).
  final int seq;
  final String? senderId;
  final String senderName;
  final String body;
  final DateTime createdAt;

  factory ChatMessage.fromJson(Map<String, dynamic> j) => ChatMessage(
        id: j['id'] as String,
        seq: (j['seq'] as num).toInt(),
        senderId: j['sender_id'] as String?,
        senderName: j['sender_name'] as String? ?? 'Warga',
        body: j['body'] as String,
        createdAt: DateTime.parse(j['created_at'] as String),
      );
}

/// Halaman pesan beserta hak menulis warga di kanal itu.
class MessagesPage {
  const MessagesPage({required this.messages, required this.canWrite, required this.muted});

  final List<ChatMessage> messages;
  final bool canWrite;

  /// True bila pengurus membisukan warga ini (tidak bisa mengirim pesan).
  final bool muted;

  factory MessagesPage.fromJson(Map<String, dynamic> j) => MessagesPage(
        messages: (j['data'] as List<dynamic>).map((e) => ChatMessage.fromJson(e as Map<String, dynamic>)).toList(),
        canWrite: j['can_write'] as bool? ?? true,
        muted: j['muted'] as bool? ?? false,
      );
}

/// Satu anggota grup (hanya nama; tanpa nomor HP/alamat).
class GroupMember {
  const GroupMember({required this.userId, required this.name, required this.isOwner});

  final String userId;
  final String name;
  final bool isOwner;

  factory GroupMember.fromJson(Map<String, dynamic> j) => GroupMember(
        userId: j['user_id'] as String,
        name: j['name'] as String? ?? 'Warga',
        isOwner: j['is_owner'] as bool? ?? false,
      );
}

/// Info grup (`GET /api/v1/chat/channels/{id}/info`). [joinCode] hanya terisi untuk pemilik grup.
class GroupInfo {
  const GroupInfo({required this.id, required this.name, required this.members, required this.isOwner, this.joinCode});

  final String id;
  final String name;
  final List<GroupMember> members;
  final bool isOwner;
  final String? joinCode;

  factory GroupInfo.fromJson(Map<String, dynamic> j) => GroupInfo(
        id: j['id'] as String,
        name: j['name'] as String,
        members: (j['members'] as List<dynamic>).map((e) => GroupMember.fromJson(e as Map<String, dynamic>)).toList(),
        isOwner: j['is_owner'] as bool? ?? false,
        joinCode: j['join_code'] as String?,
      );
}

/// Satu warga di direktori (hanya nama + blok; warga yang setuju tampil).
class DirectoryEntry {
  const DirectoryEntry({required this.userId, required this.fullName, this.addressBlock});

  final String userId;
  final String fullName;
  final String? addressBlock;

  factory DirectoryEntry.fromJson(Map<String, dynamic> j) => DirectoryEntry(
        userId: j['user_id'] as String,
        fullName: j['full_name'] as String,
        addressBlock: j['address_block'] as String?,
      );
}

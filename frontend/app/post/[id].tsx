"use client"

import { useEffect, useState } from "react"
import {
    View,
    Text,
    StyleSheet,
    Image,
    TouchableOpacity,
    ScrollView,
    TextInput,
    Alert,
    ActivityIndicator,
    Dimensions,
} from "react-native"
import { useLocalSearchParams, useRouter } from "expo-router"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { postAPI } from "../../services/api"
import { useAuthStore } from "../../store/authStore"
import { format } from "date-fns"
import { Colors } from "../../constants/Colors"
import * as Clipboard from "expo-clipboard"

const { width } = Dimensions.get("window")

interface Comment {
    text: string
    user: {
        handle: string
        profile_name: string
        avatar_base64?: string
    }
    created_at: string
}

interface Post {
    _id: string
    user_id: string
    image_base64: string
    caption: string
    stars?: number
    likes: string[]
    comments: Comment[]
    created_at: string
    user: {
        _id: string
        profile_name: string
        handle: string
        avatar_base64?: string
    }
    promo_code?: string
    promo_qr_base64?: string
    offer_description?: string
}

export default function PostDetailScreen() {
    const { id } = useLocalSearchParams<{ id: string }>()
    const router = useRouter()
    const { user } = useAuthStore()
    const [post, setPost] = useState<Post | null>(null)
    const [loading, setLoading] = useState(true)
    const [commentText, setCommentText] = useState("")
    const [submittingComment, setSubmittingComment] = useState(false)

    useEffect(() => {
        loadPost()
    }, [id])

    const loadPost = async () => {
        if (!id) return
        try {
            const response = await postAPI.getPost(id)
            setPost(response.data)
            
            // Load comments
            const commentsResponse = await postAPI.getComments(id)
            setPost(prev => prev ? { ...prev, comments: commentsResponse.data } : null)
        } catch (error) {
            console.error("Error loading post:", error)
            Alert.alert("Error", "Failed to load post")
        } finally {
            setLoading(false)
        }
    }

    const handleLike = async () => {
        if (!post || !user) return
        const isLiked = post.likes.includes(user.user_id)

        try {
            if (isLiked) {
                await postAPI.unlikePost(post._id)
                setPost({ ...post, likes: post.likes.filter(id => id !== user.user_id) })
            } else {
                await postAPI.likePost(post._id)
                setPost({ ...post, likes: [...post.likes, user.user_id] })
            }
        } catch (error) {
            console.error("Error liking post:", error)
        }
    }

    const handleComment = async () => {
        if (!post || !commentText.trim()) return

        setSubmittingComment(true)
        try {
            await postAPI.addComment(post._id, commentText)
            setCommentText("")
            await loadPost() // Reload to get updated comments
        } catch (error) {
            Alert.alert("Error", "Failed to add comment")
        } finally {
            setSubmittingComment(false)
        }
    }

    const copyPromoCode = async (code: string) => {
        await Clipboard.setStringAsync(code)
        Alert.alert("Copied!", "Promo code copied to clipboard")
    }

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 50 }} />
            </SafeAreaView>
        )
    }

    if (!post) {
        return (
            <SafeAreaView style={styles.container}>
                <Text style={styles.errorText}>Post not found</Text>
            </SafeAreaView>
        )
    }

    const isLiked = post.likes.includes(user?.user_id || "")

    return (
        <SafeAreaView style={styles.container} edges={["top"]}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} data-testid="back-button">
                    <Ionicons name="chevron-back" size={28} color={Colors.text} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Post</Text>
                <View style={{ width: 28 }} />
            </View>

            <ScrollView>
                {/* User Info */}
                <TouchableOpacity
                    style={styles.userSection}
                    onPress={() => router.push(`/user/${post.user._id}`)}
                    data-testid="user-profile-link"
                >
                    {post.user.avatar_base64 ? (
                        <Image
                            source={{ uri: `data:image/jpeg;base64,${post.user.avatar_base64}` }}
                            style={styles.avatar}
                        />
                    ) : (
                        <View style={[styles.avatar, styles.avatarPlaceholder]}>
                            <Ionicons name="person" size={28} color={Colors.textSecondary} />
                        </View>
                    )}
                    <View style={styles.userInfo}>
                        <Text style={styles.userName}>{post.user.profile_name}</Text>
                        <Text style={styles.userHandle}>{post.user.handle}</Text>
                    </View>
                </TouchableOpacity>

                {/* Post Image */}
                <Image
                    source={{ uri: `data:image/jpeg;base64,${post.image_base64}` }}
                    style={styles.postImage}
                    data-testid="post-image"
                />

                {/* Actions */}
                <View style={styles.actions}>
                    <TouchableOpacity onPress={handleLike} style={styles.actionButton} data-testid="like-button">
                        <Ionicons
                            name={isLiked ? "heart" : "heart-outline"}
                            size={32}
                            color={isLiked ? Colors.primary : Colors.text}
                        />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionButton} data-testid="comment-button">
                        <Ionicons name="chatbubble-outline" size={30} color={Colors.text} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionButton} data-testid="share-button">
                        <Ionicons name="share-outline" size={30} color={Colors.text} />
                    </TouchableOpacity>
                </View>

                {/* Likes count */}
                <View style={styles.likesSection}>
                    <Text style={styles.likesText} data-testid="likes-count">
                        {post.likes.length} {post.likes.length === 1 ? "like" : "likes"}
                    </Text>
                </View>

                {/* Rating */}
                {post.stars && (
                    <View style={styles.ratingSection}>
                        {[...Array(5)].map((_, i) => (
                            <Ionicons
                                key={i}
                                name={i < post.stars! ? "star" : "star-outline"}
                                size={20}
                                color={Colors.star}
                            />
                        ))}
                    </View>
                )}

                {/* Caption */}
                <View style={styles.captionSection}>
                    <Text style={styles.caption} data-testid="post-caption">
                        <Text style={styles.captionHandle}>{post.user.handle}</Text> {post.caption}
                    </Text>
                    <Text style={styles.timestamp}>{format(new Date(post.created_at), "MMMM d, yyyy")}</Text>
                </View>

                {/* Promo QR Code */}
                {post.promo_qr_base64 && (
                    <View style={styles.promoSection}>
                        <View style={styles.promoHeader}>
                            <Ionicons name="gift" size={24} color={Colors.primary} />
                            <Text style={styles.promoTitle}>Promo Code Available</Text>
                        </View>
                        <Text style={styles.promoDescription}>{post.offer_description}</Text>
                        <Image
                            source={{ uri: `data:image/png;base64,${post.promo_qr_base64}` }}
                            style={styles.qrCode}
                            data-testid="promo-qr-code"
                        />
                        <TouchableOpacity
                            style={styles.copyButton}
                            onPress={() => copyPromoCode(post.promo_code!)}
                            data-testid="copy-promo-button"
                        >
                            <Ionicons name="copy-outline" size={20} color={Colors.primary} />
                            <Text style={styles.copyButtonText}>Copy Code</Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* Comments Section */}
                <View style={styles.commentsSection}>
                    <Text style={styles.commentsTitle}>Comments ({post.comments.length})</Text>

                    {post.comments.map((comment, index) => (
                        <View key={index} style={styles.commentItem} data-testid={`comment-${index}`}>
                            {comment.user?.avatar_base64 ? (
                                <Image
                                    source={{ uri: `data:image/jpeg;base64,${comment.user.avatar_base64}` }}
                                    style={styles.commentAvatar}
                                />
                            ) : (
                                <View style={[styles.commentAvatar, styles.avatarPlaceholder]}>
                                    <Ionicons name="person" size={16} color={Colors.textSecondary} />
                                </View>
                            )}
                            <View style={styles.commentContent}>
                                <Text style={styles.commentText}>
                                    <Text style={styles.commentHandle}>{comment.user?.handle || "Unknown"}</Text>{" "}
                                    {comment.text}
                                </Text>
                                {comment.created_at && (
                                    <Text style={styles.commentTime}>
                                        {format(new Date(comment.created_at), "MMM d")}
                                    </Text>
                                )}
                            </View>
                        </View>
                    ))}

                    {post.comments.length === 0 && (
                        <Text style={styles.noComments}>No comments yet. Be the first to comment!</Text>
                    )}
                </View>
            </ScrollView>

            {/* Comment Input */}
            <View style={styles.commentInputContainer}>
                <TextInput
                    style={styles.commentInput}
                    placeholder="Add a comment..."
                    placeholderTextColor={Colors.textSecondary}
                    value={commentText}
                    onChangeText={setCommentText}
                    data-testid="comment-input"
                />
                <TouchableOpacity
                    style={[styles.sendButton, !commentText.trim() && styles.sendButtonDisabled]}
                    onPress={handleComment}
                    disabled={!commentText.trim() || submittingComment}
                    data-testid="send-comment-button"
                >
                    {submittingComment ? (
                        <ActivityIndicator size="small" color={Colors.white} />
                    ) : (
                        <Ionicons name="send" size={20} color={Colors.white} />
                    )}
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.backgroundDark,
    },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: "600",
        color: Colors.text,
    },
    userSection: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        gap: 12,
    },
    avatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
    },
    avatarPlaceholder: {
        backgroundColor: Colors.cardBackgroundLight,
        justifyContent: "center",
        alignItems: "center",
    },
    userInfo: {
        flex: 1,
    },
    userName: {
        fontSize: 16,
        fontWeight: "600",
        color: Colors.text,
    },
    userHandle: {
        fontSize: 14,
        color: Colors.textSecondary,
        marginTop: 2,
    },
    postImage: {
        width,
        height: width,
        backgroundColor: Colors.cardBackgroundLight,
    },
    actions: {
        flexDirection: "row",
        paddingHorizontal: 12,
        paddingVertical: 12,
        gap: 20,
    },
    actionButton: {
        padding: 4,
    },
    likesSection: {
        paddingHorizontal: 16,
        marginBottom: 8,
    },
    likesText: {
        fontSize: 15,
        fontWeight: "600",
        color: Colors.text,
    },
    ratingSection: {
        flexDirection: "row",
        paddingHorizontal: 16,
        gap: 4,
        marginBottom: 12,
    },
    captionSection: {
        paddingHorizontal: 16,
        marginBottom: 16,
    },
    caption: {
        fontSize: 15,
        color: Colors.text,
        lineHeight: 22,
    },
    captionHandle: {
        fontWeight: "600",
    },
    timestamp: {
        fontSize: 12,
        color: Colors.textSecondary,
        marginTop: 8,
    },
    promoSection: {
        margin: 16,
        padding: 16,
        backgroundColor: Colors.cardBackground,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: Colors.primary,
    },
    promoHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginBottom: 8,
    },
    promoTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: Colors.text,
    },
    promoDescription: {
        fontSize: 14,
        color: Colors.textSecondary,
        marginBottom: 16,
    },
    qrCode: {
        width: 200,
        height: 200,
        alignSelf: "center",
        marginBottom: 12,
    },
    copyButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 12,
        backgroundColor: Colors.cardBackgroundLight,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: Colors.primary,
    },
    copyButtonText: {
        fontSize: 14,
        fontWeight: "600",
        color: Colors.primary,
    },
    commentsSection: {
        padding: 16,
        borderTopWidth: 1,
        borderTopColor: Colors.border,
    },
    commentsTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: Colors.text,
        marginBottom: 16,
    },
    commentItem: {
        flexDirection: "row",
        marginBottom: 16,
        gap: 12,
    },
    commentAvatar: {
        width: 36,
        height: 36,
        borderRadius: 18,
    },
    commentContent: {
        flex: 1,
    },
    commentText: {
        fontSize: 14,
        color: Colors.text,
        lineHeight: 20,
    },
    commentHandle: {
        fontWeight: "600",
    },
    commentTime: {
        fontSize: 12,
        color: Colors.textSecondary,
        marginTop: 4,
    },
    noComments: {
        fontSize: 14,
        color: Colors.textSecondary,
        textAlign: "center",
        marginTop: 8,
    },
    commentInputContainer: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: Colors.cardBackground,
        borderTopWidth: 1,
        borderTopColor: Colors.border,
        gap: 12,
    },
    commentInput: {
        flex: 1,
        backgroundColor: Colors.cardBackgroundLight,
        borderRadius: 24,
        paddingHorizontal: 16,
        paddingVertical: 10,
        fontSize: 14,
        color: Colors.text,
    },
    sendButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: Colors.primary,
        justifyContent: "center",
        alignItems: "center",
    },
    sendButtonDisabled: {
        opacity: 0.5,
    },
    errorText: {
        fontSize: 16,
        color: Colors.textSecondary,
        textAlign: "center",
        marginTop: 50,
    },
})

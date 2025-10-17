"use client"

import { useState, useEffect } from "react"
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    Image,
    TouchableOpacity,
    RefreshControl,
    Dimensions,
    Alert,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { postAPI } from "../../services/api"
import { useAuthStore } from "../../store/authStore"
import { format } from "date-fns"
import { realtimeClient, type RealtimeEvent } from "../../services/realtime"
import { notifyNewPost } from "../../services/notifications"
import { useRouter } from "expo-router"
import { TextInput } from "react-native"
import * as Clipboard from "expo-clipboard"

const { width } = Dimensions.get("window")

interface Post {
    _id: string
    user_id: string
    image_base64: string
    caption: string
    stars?: number
    likes: string[]
    comments: any[]
    created_at: string
    user: {
        profile_name: string
        handle: string
        avatar_base64?: string
        _id?: string
    }
    promo_code?: string
    promo_qr_base64?: string
    offer_description?: string
    post_type: string
}
interface Comment {
    text: string;
    user: {
        handle: string;
        profile_name: string;
    };
}


export default function FeedScreen() {
    const { user } = useAuthStore()
    const router = useRouter()
    const [posts, setPosts] = useState<Post[]>([])
    const [loading, setLoading] = useState(true)
    const [refreshing, setRefreshing] = useState(false)
    const [feedType, setFeedType] = useState<"trending" | "following">("trending")
    const [hasNewPosts, setHasNewPosts] = useState(false)
    const [composerPostId, setComposerPostId] = useState<string | null>(null)
    const [commentText, setCommentText] = useState<string>("")
    // Inside your component function:
    const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
    const [loadedComments, setLoadedComments] = useState<Record<string, Comment[]>>({});
    const loadFeed = async () => {
        try {
            const response = feedType === "trending" ? await postAPI.getTrendingFeed() : await postAPI.getFollowingFeed()
            setPosts(response.data)
        } catch (error) {
            console.error("Error loading feed:", error)
        } finally {
            setLoading(false)
            setRefreshing(false)
        }
    }

    useEffect(() => {
        loadFeed()
    }, [feedType])


    const handleViewComments = async (postId: string) => {
        // If comments for this post are already expanded, collapse them
        if (expandedPostId === postId) {
            setExpandedPostId(null);
            return;
        }

        // If comments are already loaded, just expand the view
        if (loadedComments[postId]) {
            setExpandedPostId(postId);
            return;
        }

        // Otherwise, fetch comments from the API
        try {
            const response = await postAPI.getComments(postId); // Uses the function from api.ts
            setLoadedComments(prevComments => ({
                ...prevComments,
                [postId]: response.data,
            }));
            setExpandedPostId(postId); // Expand the view
        } catch (error) {
            console.error("Failed to fetch comments:", error);
            Alert.alert("Error", "Could not load comments.");
        }
    };

    useEffect(() => {
        const unsubscribe = realtimeClient.subscribe((event: RealtimeEvent) => {
            if (event.type === "new_post") {
                setHasNewPosts(true)
                // Fire a local notification so users see it in the notification bar
                notifyNewPost()
            }
        })
        return () => {
            unsubscribe()
        }
    }, [])

    const handleLike = async (postId: string, isLiked: boolean) => {
        try {
            if (isLiked) {
                await postAPI.unlikePost(postId)
            } else {
                await postAPI.likePost(postId)
            }

            // Update local state
            setPosts(
                posts.map((post) => {
                    if (post._id === postId) {
                        const likes = isLiked
                            ? post.likes.filter((id) => id !== user?.user_id)
                            : [...post.likes, user?.user_id || ""]
                        return { ...post, likes }
                    }
                    return post
                }),
            )
        } catch (error) {
            console.error("Error liking post:", error)
        }
    }

    const copyPromoCode = async (code: string) => {
        await Clipboard.setStringAsync(code)
        Alert.alert("Copied!", "Promo code copied to clipboard")
    }

    const submitComment = async (postId: string) => {
        const text = commentText.trim()
        if (!text) return
        try {
            await postAPI.addComment(postId, text)
            // Optimistically bump comment count
            setPosts((prev) => prev.map((p) => (p._id === postId ? { ...p, comments: [...p.comments, {} as any] } : p)))
            setCommentText("")
            setComposerPostId(null)
        } catch (e) {
            Alert.alert("Error", "Failed to add comment")
        }
    }

    const renderPost = ({ item }: { item: Post }) => {
        const isLiked = item.likes.includes(user?.user_id || "")

        // Safer navigation handler
        const handleProfilePress = () => {
            const userId = item.user?._id || item.user_id
            if (userId) {
                router.push(`/user/${userId}`)
            } else {
                console.warn("User ID not found, cannot navigate.")
                Alert.alert("Error", "Could not open user profile.")
            }
        }

        return (
            <View style={styles.postCard}>
                <View style={styles.postHeader}>
                    <TouchableOpacity
                        style={styles.userInfo}
                        onPress={handleProfilePress} // Use the safe handler
                    >
                        {item.user.avatar_base64 ? (
                            <Image source={{ uri: `data:image/jpeg;base64,${item.user.avatar_base64}` }} style={styles.avatar} />
                        ) : (
                            <View style={[styles.avatar, styles.avatarPlaceholder]}>
                                <Ionicons name="person" size={24} color="#999" />
                            </View>
                        )}
                        <View>
                            <Text style={styles.userName}>{item.user.profile_name}</Text>
                            <Text style={styles.userHandle}>{item.user.handle}</Text>
                        </View>
                    </TouchableOpacity>
                </View>

                <Image source={{ uri: `data:image/jpeg;base64,${item.image_base64}` }} style={styles.postImage} />

                <View style={styles.postActions}>
                    <TouchableOpacity style={styles.actionButton} onPress={() => handleLike(item._id, isLiked)}>
                        <Ionicons name={isLiked ? "heart" : "heart-outline"} size={28} color={isLiked ? "#FF6B6B" : "#fff"} />
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => setComposerPostId((prev) => (prev === item._id ? null : item._id))}
                    >
                        <Ionicons name="chatbubble-outline" size={26} color="#fff" />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionButton}>
                        <Ionicons name="share-outline" size={26} color="#fff" />
                    </TouchableOpacity>
                </View>

                <View style={styles.postInfo}>
                    <Text style={styles.likes}>{item.likes.length} likes</Text>

                    {item.stars && (
                        <View style={styles.rating}>
                            {[...Array(5)].map((_, i) => (
                                <Ionicons key={i} name={i < item.stars! ? "star" : "star-outline"} size={16} color="#FFD700" />
                            ))}
                        </View>
                    )}

                    <Text style={styles.caption}>
                        <Text style={styles.captionUser}>{item.user.handle}</Text> {item.caption}
                    </Text>

                    {item.promo_qr_base64 && (
                        <View style={styles.promoCard}>
                            <Ionicons name="gift" size={24} color="#FC8019" />
                            <View style={styles.promoInfo}>
                                <Text style={styles.promoText}>{item.offer_description}</Text>
                                <Image 
                                    source={{ uri: `data:image/png;base64,${item.promo_qr_base64}` }}
                                    style={styles.promoQR}
                                />
                            </View>
                            <TouchableOpacity onPress={() => copyPromoCode(item.promo_code!)}>
                                <Ionicons name="copy-outline" size={20} color="#999" />
                            </TouchableOpacity>
                        </TouchableOpacity>
                    )}

                    {/* Safer comment preview: check if user handle exists */}
                    {item.comments.length > 0 && expandedPostId !== item._id && item.comments[0]?.user?.handle && (
                        <View style={styles.commentItem}>
                            <Text style={styles.commentText}>
                                <Text style={styles.commentUser}>{item.comments[0].user.handle}</Text> {item.comments[0].text}
                            </Text>
                        </View>
                    )}

                    {/* "View comments" button */}
                    {item.comments.length > 1 && (
                        <TouchableOpacity onPress={() => handleViewComments(item._id)}>
                            <Text style={styles.viewComments}>
                                {expandedPostId === item._id ? "Hide comments" : `View all ${item.comments.length} comments`}
                            </Text>
                        </TouchableOpacity>
                    )}

                    {/* Conditionally render the loaded comments */}
                    {expandedPostId === item._id && loadedComments[item._id] && (
                        <View style={styles.commentsContainer}>
                            {loadedComments[item._id].slice(0, 10).map((comment, index) => (
                                <View key={index} style={styles.commentItem}>
                                    <Text style={styles.commentText}>
                                        <Text style={styles.commentUser}>{comment.user.handle}</Text> {comment.text}
                                    </Text>
                                </View>
                            ))}
                        </View>
                    )}

                    {composerPostId === item._id && (
                        <View style={styles.commentComposer}>
                            <TextInput
                                style={styles.commentInput}
                                placeholder="Add a comment..."
                                placeholderTextColor="#888"
                                value={commentText}
                                onChangeText={setCommentText}
                            />
                            <TouchableOpacity
                                style={[styles.sendButton, !commentText.trim() && { opacity: 0.5 }]}
                                disabled={!commentText.trim()}
                                onPress={() => submitComment(item._id)}
                            >
                                <Ionicons name="send" size={18} color="#fff" />
                            </TouchableOpacity>
                        </View>
                    )}

                    <Text style={styles.timestamp}>{format(new Date(item.created_at), "MMM d, yyyy")}</Text>
                </View>
            </View>
        )
    }
    return (
        <SafeAreaView style={styles.container} edges={["top"]}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Foodies Circle</Text>
            </View>

            {hasNewPosts && (
                <TouchableOpacity
                    style={styles.newBanner}
                    onPress={async () => {
                        setHasNewPosts(false)
                        setRefreshing(true)
                        await loadFeed()
                    }}
                >
                    <Ionicons name="sparkles" size={18} color="#fff" />
                    <Text style={styles.newBannerText}>New posts available — tap to refresh</Text>
                </TouchableOpacity>
            )}

            <View style={styles.feedToggle}>
                <TouchableOpacity
                    style={[styles.toggleButton, feedType === "trending" && styles.toggleButtonActive]}
                    onPress={() => setFeedType("trending")}
                >
                    <Text style={[styles.toggleText, feedType === "trending" && styles.toggleTextActive]}>Trending</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.toggleButton, feedType === "following" && styles.toggleButtonActive]}
                    onPress={() => setFeedType("following")}
                >
                    <Text style={[styles.toggleText, feedType === "following" && styles.toggleTextActive]}>Following</Text>
                </TouchableOpacity>
            </View>

            <FlatList
                data={posts}
                renderItem={renderPost}
                keyExtractor={(item) => item._id}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => {
                            setRefreshing(true)
                            loadFeed()
                        }}
                        tintColor="#FF6B6B"
                    />
                }
                contentContainerStyle={styles.list}
            />
        </SafeAreaView>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#0a0a0a",
    },
    header: {
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: "#2a2a2a",
    },
    newBanner: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: "#2a2a2a",
        marginHorizontal: 16,
        marginTop: 12,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 8,
    },
    newBannerText: {
        color: "#fff",
        fontSize: 13,
        fontWeight: "600",
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: "bold",
        color: "#fff",
    },
    feedToggle: {
        flexDirection: "row",
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 8,
    },
    toggleButton: {
        flex: 1,
        paddingVertical: 8,
        alignItems: "center",
        borderRadius: 8,
    },
    toggleButtonActive: {
        backgroundColor: "#FF6B6B",
    },
    toggleText: {
        color: "#999",
        fontSize: 14,
        fontWeight: "600",
    },
    toggleTextActive: {
        color: "#fff",
    },
    list: {
        paddingBottom: 16,
    },
    postCard: {
        marginBottom: 24,
        backgroundColor: "#1a1a1a",
    },
    postHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        padding: 12,
    },
    userInfo: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
    },
    avatarPlaceholder: {
        backgroundColor: "#2a2a2a",
        justifyContent: "center",
        alignItems: "center",
    },
    userName: {
        color: "#fff",
        fontSize: 14,
        fontWeight: "600",
    },
    userHandle: {
        color: "#999",
        fontSize: 12,
    },
    postImage: {
        width,
        height: width,
        backgroundColor: "#2a2a2a",
    },
    postActions: {
        flexDirection: "row",
        paddingHorizontal: 12,
        paddingVertical: 8,
        gap: 16,
    },
    actionButton: {
        padding: 4,
    },
    postInfo: {
        paddingHorizontal: 12,
        paddingBottom: 12,
    },
    likes: {
        color: "#fff",
        fontSize: 14,
        fontWeight: "600",
        marginBottom: 4,
    },
    rating: {
        flexDirection: "row",
        gap: 2,
        marginBottom: 8,
    },
    caption: {
        color: "#fff",
        fontSize: 14,
        lineHeight: 20,
    },
    captionUser: {
        fontWeight: "600",
    },
    promoCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#2a2a2a",
        padding: 12,
        borderRadius: 8,
        marginTop: 8,
        gap: 12,
    },
    promoInfo: {
        flex: 1,
    },
    promoText: {
        color: "#fff",
        fontSize: 14,
        marginBottom: 4,
    },
    promoCode: {
        color: "#FF6B6B",
        fontSize: 16,
        fontWeight: "bold",
    },
   
    timestamp: {
        color: "#666",
        fontSize: 11,
        marginTop: 4,
    },
    commentComposer: {
        marginTop: 8,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#1f1f1f",
        borderRadius: 8,
        paddingHorizontal: 8,
        paddingVertical: 6,
        gap: 8,
    },
    commentInput: {
        flex: 1,
        color: "#fff",
        fontSize: 14,
        paddingVertical: 6,
    },
    sendButton: {
        backgroundColor: "#FF6B6B",
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 6,
    },
    commentsContainer: {
        marginTop: 8,
    },
    commentItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
    },
    commentText: {
        color: '#fff',
        fontSize: 14,
        lineHeight: 18,
    },
    commentUser: {
        fontWeight: 'bold',
        color: '#fff',
        marginRight: 4,
    },
    viewComments: { // Ensure you have this style from your original code
        color: '#888',
        fontSize: 14,
        marginTop: 8
    }
})

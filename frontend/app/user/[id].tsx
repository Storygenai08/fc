"use client"

import { useEffect, useState } from "react"
import { View, Text, StyleSheet, Image, TouchableOpacity, ScrollView, Dimensions, Alert } from "react-native"
import { useLocalSearchParams, useRouter } from "expo-router"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { useAuthStore } from "../../store/authStore"
import { userAPI, restaurantAPI, authAPI } from "../../services/api"

const { width } = Dimensions.get("window")
const imageSize = width / 3 - 2

export default function OtherProfileScreen() {
    const { id } = useLocalSearchParams<{ id: string }>()
    const router = useRouter()
    const { user: me, setUser } = useAuthStore()
    const token = useAuthStore((s) => s.token)

    const [profile, setProfile] = useState<any>(null)
    const [posts, setPosts] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [followPending, setFollowPending] = useState(false)
    const isSelf = me?.user_id === id

    const load = async () => {
        if (!id) return
        setLoading(true)
        try {
            const u = await userAPI.getUser(id)
            setProfile(u.data)
            if (u.data.user_type === "Restaurant") {
                const res = await restaurantAPI.getTaggedPosts(id)
                setPosts(res.data)
            } else {
                const res = await userAPI.getUserPosts(id)
                setPosts(res.data)
            }
        } catch (e) {
            Alert.alert("Error", "Failed to load profile")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        load()
    }, [id])

    const isFollowing = !!(profile?.followers || []).includes(me?.user_id)

    const toggleFollow = async () => {
        if (!profile) return

        const state = useAuthStore.getState()
        if (!state.user?.user_id && state.token) {
            try {
                const meRes = await authAPI.getMe()
                state.setUser(meRes.data)
            } catch {
                // ignore, will gate below if still missing
            }
        }

        const currentUserId = useAuthStore.getState().user?.user_id
        if (!currentUserId) {
            Alert.alert("Login required", "Please log in to follow users.")
            return
        }

        const targetId = profile.user_id || profile._id
        if (!targetId || currentUserId === targetId) {
            return // cannot follow yourself or invalid target
        }

        if (followPending) return
        setFollowPending(true)
        const currentlyFollowing = isFollowing

        try {
            if (currentlyFollowing) {
                await userAPI.unfollowUser(targetId)
            } else {
                await userAPI.followUser(targetId)
            }

            setProfile((prev: any) => {
                if (!prev) return prev
                const set = new Set(prev.followers || [])
                if (currentlyFollowing) set.delete(currentUserId)
                else set.add(currentUserId)
                return { ...prev, followers: Array.from(set) }
            })

            // Refresh my profile
            try {
                const meRes = await authAPI.getMe()
                setUser(meRes.data)
            } catch { }
        } catch (e) {
            Alert.alert("Error", "Failed to update follow")
        } finally {
            setFollowPending(false)
        }
    }

    if (!profile) return null

    return (
        <SafeAreaView style={styles.container} edges={["top"]}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()}>
                    <Ionicons name="chevron-back" size={24} color="#fff" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{profile.profile_name}</Text>
                <View style={{ width: 24 }} />
            </View>

            <ScrollView>
                <View style={styles.profileHeader}>
                    {profile.avatar_base64 ? (
                        <Image source={{ uri: `data:image/jpeg;base64,${profile.avatar_base64}` }} style={styles.avatar} />
                    ) : (
                        <View style={[styles.avatar, styles.avatarPlaceholder]}>
                            <Ionicons name={profile.user_type === "Restaurant" ? "restaurant" : "person"} size={48} color="#999" />
                        </View>
                    )}
                    <Text style={styles.profileName}>{profile.profile_name}</Text>
                    <Text style={styles.profileHandle}>{profile.handle}</Text>

                    <View style={styles.stats}>
                        <View style={styles.stat}>
                            <Text style={styles.statNumber}>{posts.length}</Text>
                            <Text style={styles.statLabel}>Posts</Text>
                        </View>
                        <View style={styles.stat}>
                            <Text style={styles.statNumber}>{profile.followers?.length || 0}</Text>
                            <Text style={styles.statLabel}>Followers</Text>
                        </View>
                        <View style={styles.stat}>
                            <Text style={styles.statNumber}>{profile.following?.length || 0}</Text>
                            <Text style={styles.statLabel}>Following</Text>
                        </View>
                    </View>

                    {!isSelf && (
                        <TouchableOpacity
                            style={[
                                styles.followButton,
                                isFollowing && { backgroundColor: "#2a2a2a", borderWidth: 1, borderColor: "#FF6B6B" },
                                followPending && { opacity: 0.6 },
                            ]}
                            onPress={toggleFollow}
                            disabled={followPending}
                        >
                            <Text style={styles.followText}>{isFollowing ? "Following" : "Follow"}</Text>
                        </TouchableOpacity>
                    )}

                    {profile.user_type === "Restaurant" && profile.restaurant_details?.location?.address && (
                        <View style={{ marginTop: 8 }}>
                            <Text style={styles.detailText}>
                                <Ionicons name="location" size={16} color="#999" /> {profile.restaurant_details.location.address}
                            </Text>
                        </View>
                    )}
                </View>

                <View style={styles.postsGrid}>
                    {posts.map((p) => (
                        <TouchableOpacity 
                            key={p._id} 
                            style={styles.postItem}
                            onPress={() => router.push(`/post/${p._id}`)}
                            data-testid={`post-grid-item-${p._id}`}
                        >
                            <Image source={{ uri: `data:image/jpeg;base64,${p.image_base64}` }} style={styles.postImage} />
                        </TouchableOpacity>
                    ))}
                    {posts.length === 0 && (
                        <View style={styles.emptyState}>
                            <Ionicons name="grid-outline" size={48} color="#666" />
                            <Text style={styles.emptyText}>No posts yet</Text>
                        </View>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#0a0a0a" },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: "#2a2a2a",
    },
    headerTitle: { fontSize: 18, fontWeight: "600", color: "#fff" },
    profileHeader: { alignItems: "center", padding: 24 },
    avatar: { width: 100, height: 100, borderRadius: 50 },
    avatarPlaceholder: { backgroundColor: "#2a2a2a", justifyContent: "center", alignItems: "center" },
    profileName: { color: "#fff", fontSize: 22, fontWeight: "bold", marginTop: 12 },
    profileHandle: { color: "#999", fontSize: 14, marginTop: 4 },
    stats: { flexDirection: "row", marginTop: 16, gap: 32 },
    stat: { alignItems: "center" },
    statNumber: { color: "#fff", fontSize: 18, fontWeight: "bold" },
    statLabel: { color: "#999", fontSize: 12, marginTop: 2 },
    followButton: {
        marginTop: 16,
        backgroundColor: "#FF6B6B",
        paddingHorizontal: 24,
        paddingVertical: 10,
        borderRadius: 8,
    },
    followText: { color: "#fff", fontSize: 14, fontWeight: "600" },
    detailText: { color: "#999", fontSize: 14 },
    postsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 2, padding: 2 },
    postItem: { width: imageSize, height: imageSize },
    postImage: { width: "100%", height: "100%" },
    emptyState: { padding: 48, alignItems: "center", width: "100%" },
    emptyText: { color: "#666", fontSize: 16, marginTop: 8 },
})

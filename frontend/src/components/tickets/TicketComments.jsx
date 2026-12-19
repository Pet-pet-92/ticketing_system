import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext'; // <-- Added
import api from '../../api/axios';
import FileUpload from '../common/FileUpload';

const TicketComments = ({ ticketId }) => {
    const { user } = useAuth();
    const { theme, colors } = useTheme(); // <-- Added
    const [comments, setComments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [newComment, setNewComment] = useState('');
    const [commentAttachments, setCommentAttachments] = useState([]);
    const [error, setError] = useState('');

    const chatEndRef = useRef(null);

    const scrollToBottom = () => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [comments]);

    const fetchComments = async (isPolling = false) => {
        if (!isPolling) setLoading(true);
        try {
            const response = await api.get(`/tickets/${ticketId}/comments/`);
            setComments(response.data || []);
        } catch (err) {
            if (!isPolling) {
                setError('Failed to load comments');
                console.error("Django Error:", err.response?.data);
            }
        } finally {
            if (!isPolling) setLoading(false);
        }
    };

    useEffect(() => {
        if (ticketId) {
            fetchComments();
            const interval = setInterval(() => {
                fetchComments(true);
            }, 5000);
            return () => clearInterval(interval);
        }
    }, [ticketId]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!newComment.trim() && commentAttachments.length === 0) return;

        setSubmitting(true);
        setError('');
        try {
            const formData = new FormData();
            formData.append('comment', newComment.trim());

            commentAttachments.forEach((item) => {
                const rawFile = item instanceof File ? item : item.file;
                if (rawFile) {
                    formData.append('attachments', rawFile, rawFile.name);
                }
            });

            await api.post(`/tickets/${ticketId}/add_comment/`, formData);

            setNewComment('');
            setCommentAttachments([]);
            fetchComments(true);
        } catch (err) {
            setError('Failed to add comment');
            console.error("Django Error:", err.response?.data);
        } finally {
            setSubmitting(false);
        }
    };

    const renderAttachments = (attachments) => {
        if (!attachments || attachments.length === 0) return null;
        const pillBg = theme === 'dark' ? '#374151' : '#e5e7eb';
        const pillColor = theme === 'dark' ? '#e5e7eb' : '#1f2937';

        return (
            <div style={{ marginTop: '8px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {attachments.map((att) => {
                    const fileUrl = att.file.startsWith('http')
                        ? att.file
                        : `http://127.0.0.1:8000${att.file}`;

                    return (
                        <a
                            key={att.id}
                            href={fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '4px 10px',
                                background: pillBg,
                                borderRadius: '4px',
                                fontSize: '12px',
                                color: pillColor,
                                textDecoration: 'none',
                                fontWeight: '500',
                            }}
                        >
                            📄 {att.filename} ({att.size_display || `${(att.file_size / 1024).toFixed(1)} KB`})
                        </a>
                    );
                })}
            </div>
        );
    };

    if (loading && comments.length === 0) {
        return (
            <div style={{ padding: '16px', textAlign: 'center', color: colors.text }}>
                <p>Loading comments...</p>
            </div>
        );
    }

    return (
        <div style={{ marginTop: '24px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px', color: colors.text }}>
                Conversation ({comments.length})
            </h3>

            {error && (
                <div style={{
                    background: '#fee2e2',
                    border: '1px solid #fecaca',
                    color: '#dc2626',
                    padding: '12px',
                    borderRadius: '4px',
                    marginBottom: '16px',
                }}>
                    {error}
                </div>
            )}

            {/* Chat Container */}
            <div style={{
                maxHeight: '450px',
                overflowY: 'auto',
                marginBottom: '16px',
                padding: '16px',
                background: colors.card,
                border: `1px solid ${colors.border}`,
                borderRadius: '8px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
            }}>
                {comments.length === 0 ? (
                    <p style={{ color: colors.textMuted, textAlign: 'center', padding: '20px', margin: '0 auto' }}>
                        No messages yet. Start the conversation!
                    </p>
                ) : (
                    comments.map((comment) => {
                        const isOwnComment = comment.user_name === user?.username;
                        const isAgentComment = comment.user_role === 'Agent';

                        // ✅ Theme-aware bubble colors
                        const ownBg = theme === 'dark' ? '#1e4620' : '#dcf8c6';    // deep green in dark
                        const otherBg = theme === 'dark' ? '#374151' : '#f3f4f6';  // dark gray
                        const bubbleBg = isOwnComment ? ownBg : otherBg;
                        const bubbleText = theme === 'dark' ? '#f9fafb' : '#1f2937';
                        const nameColor = isOwnComment
                            ? (theme === 'dark' ? '#86efac' : '#1b5e20')
                            : (theme === 'dark' ? '#cbd5e1' : '#374151');
                        const timeColor = theme === 'dark' ? '#9ca3af' : '#6b7280';

                        return (
                            <div
                                key={comment.id}
                                style={{
                                    display: 'flex',
                                    justifyContent: isOwnComment ? 'flex-end' : 'flex-start',
                                    width: '100%'
                                }}
                            >
                                <div
                                    style={{
                                        maxWidth: '75%',
                                        padding: '10px 14px',
                                        borderRadius: '12px',
                                        background: bubbleBg,
                                        borderBottomRightRadius: isOwnComment ? '2px' : '12px',
                                        borderBottomLeftRadius: isOwnComment ? '12px' : '2px',
                                        boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                                    }}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', gap: '12px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <span style={{ fontWeight: '600', fontSize: '13px', color: nameColor }}>
                                                {isOwnComment ? 'You' : comment.user_name}
                                            </span>
                                            {isAgentComment && !isOwnComment && (
                                                <span style={{
                                                    padding: '2px 6px',
                                                    borderRadius: '4px',
                                                    fontSize: '10px',
                                                    background: '#2563eb',
                                                    color: 'white',
                                                }}>
                                                    Agent
                                                </span>
                                            )}
                                        </div>
                                        <span style={{ fontSize: '11px', color: timeColor }}>
                                            {new Date(comment.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </div>

                                    <p style={{
                                        margin: 0,
                                        fontSize: '14px',
                                        color: bubbleText,
                                        wordWrap: 'break-word',
                                        whiteSpace: 'pre-wrap'
                                    }}>
                                        {comment.comment}
                                    </p>

                                    {renderAttachments(comment.attachments)}
                                </div>
                            </div>
                        );
                    })
                )}
                <div ref={chatEndRef} />
            </div>

            {/* Input Form */}
            <form onSubmit={handleSubmit} style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                background: colors.card,
                padding: '16px',
                borderRadius: '12px',
                border: `1px solid ${colors.border}`
            }}>
                <div style={{ display: 'flex', gap: '12px' }}>
                    <input
                        type="text"
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        placeholder="Type your message..."
                        style={{
                            flex: 1,
                            padding: '12px',
                            border: `1px solid ${colors.border}`,
                            borderRadius: '20px',
                            fontSize: '14px',
                            outline: 'none',
                            background: theme === 'dark' ? '#111827' : 'white',
                            color: colors.text,
                        }}
                        disabled={submitting}
                    />
                    <button
                        type="submit"
                        disabled={submitting || (!newComment.trim() && commentAttachments.length === 0)}
                        style={{
                            padding: '10px 24px',
                            background: submitting || (!newComment.trim() && commentAttachments.length === 0) ? '#93c5fd' : '#2563eb',
                            color: 'white',
                            border: 'none',
                            borderRadius: '20px',
                            fontWeight: '600',
                            cursor: submitting || (!newComment.trim() && commentAttachments.length === 0) ? 'not-allowed' : 'pointer',
                        }}
                    >
                        {submitting ? 'Sending...' : 'Send'}
                    </button>
                </div>

                <FileUpload
                    onFilesSelected={setCommentAttachments}
                    multiple={true}
                    accept="image/*,.pdf,.doc,.docx,.txt,.zip"
                />
            </form>
        </div>
    );
};

export default TicketComments;
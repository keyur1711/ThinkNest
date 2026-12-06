const mongoose = require('mongoose');
const Comment = require('../models/Comment');
const Blog = require('../models/Blog');

const addComment = async (req, res) => {
  try {
    const { name, email, comment, blogId } = req.body;

    if (!name || !email || !comment || !blogId) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email, comment, and blogId',
      });
    }

    if (!mongoose.isValidObjectId(blogId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid blogId',
      });
    }

    const exists = await Blog.exists({ _id: blogId });
    if (!exists) {
      return res.status(404).json({
        success: false,
        message: 'Blog not found',
      });
    }

    const newComment = await Comment.create({
      name: name.trim(),
      email: email.trim(),
      comment: comment.trim(),
      blogId,
    });

    res.status(201).json({
      success: true,
      message: 'Comment added successfully',
      data: newComment,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error adding comment',
      error: error.message,
    });
  }
};

const getAllComments = async (req, res) => {
  try {
    const comments = await Comment.find()
      .sort({ createdAt: -1 })
      .populate('blogId', 'title slug')
      .lean();

    const formatted = comments.map((c) => {
      const populatedBlog = c.blogId && typeof c.blogId === 'object' ? c.blogId : null;
      return {
        ...c,
        blogId: populatedBlog ? populatedBlog._id : c.blogId,
        blogTitle: populatedBlog ? populatedBlog.title : '',
      };
    });

    res.status(200).json({
      success: true,
      count: formatted.length,
      data: formatted,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching comments',
      error: error.message,
    });
  }
};

const getCommentsByBlog = async (req, res) => {
  try {
    const { blogId } = req.params;
    if (!mongoose.isValidObjectId(blogId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid blogId',
      });
    }

    const comments = await Comment.find({ blogId })
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: comments.length,
      data: comments,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching comments',
      error: error.message,
    });
  }
};

const deleteComment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid comment ID',
      });
    }

    const comment = await Comment.findByIdAndDelete(id).lean();
    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Comment deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting comment',
      error: error.message,
    });
  }
};

module.exports = {
  addComment,
  getAllComments,
  getCommentsByBlog,
  deleteComment,
};

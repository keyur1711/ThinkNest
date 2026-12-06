const mongoose = require('mongoose');
const Blog = require('../models/Blog');
const Comment = require('../models/Comment');

const computeReadingTime = (content) => {
  if (!content) return 1;
  const words = String(content)
    .replace(/<[^>]*>/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
};

const createBlog = async (req, res) => {
  try {
    const { title, description, content, category, tags, author } = req.body;
    const featuredImageUrl = req.file ? req.file.path : '';

    if (!title || !description || !content || !category) {
      return res.status(400).json({
        success: false,
        message: 'Please provide title, description, content, and category',
      });
    }

    let tagsArray = [];
    if (tags) {
      if (typeof tags === 'string') {
        try {
          tagsArray = JSON.parse(tags);
        } catch {
          tagsArray = tags.split(',').map((t) => t.trim()).filter(Boolean);
        }
      } else if (Array.isArray(tags)) {
        tagsArray = tags;
      }
    }

    const blog = await Blog.create({
      title,
      description,
      content,
      category,
      tags: tagsArray,
      ...(author ? { author: author.trim() } : {}),
      featuredImage: featuredImageUrl,
    });

    res.status(201).json({
      success: true,
      message: 'Blog created successfully',
      data: blog,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A blog with this slug already exists',
      });
    }
    res.status(500).json({
      success: false,
      message: 'Error creating blog',
      error: error.message,
    });
  }
};

const getAllBlogs = async (req, res) => {
  try {
    const {
      search,
      category,
      sort,
      summary,
      page: pageParam,
      limit: limitParam,
    } = req.query;
    const filter = {};

    if (search && search.trim()) {
      const regex = new RegExp(
        search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i'
      );
      filter.$or = [
        { title: regex },
        { description: regex },
        { tags: regex },
      ];
    }

    if (category && category.trim()) {
      filter.category = new RegExp(
        `^${category.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
        'i'
      );
    }

    const page = Math.max(1, parseInt(pageParam, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(limitParam, 10) || 10));
    const skip = (page - 1) * limit;

    const sortObj =
      sort === 'views'
        ? { views: -1, createdAt: -1 }
        : { createdAt: -1 };

    const isSummary = summary === 'true' || summary === '1';
    const projection = isSummary ? { content: 0, __v: 0 } : { __v: 0 };

    const [total, blogs] = await Promise.all([
      Blog.countDocuments(filter),
      Blog.find(filter, projection)
        .sort(sortObj)
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    res.status(200).json({
      success: true,
      data: blogs,
      total,
      page,
      totalPages,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching blogs',
      error: error.message,
    });
  }
};

const getBlogById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid blog ID',
      });
    }

    const blog = await Blog.findById(id).lean();
    if (!blog) {
      return res.status(404).json({
        success: false,
        message: 'Blog not found',
      });
    }

    res.status(200).json({
      success: true,
      data: blog,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching blog',
      error: error.message,
    });
  }
};

const getSingleBlogBySlug = async (req, res) => {
  try {
    const { slug } = req.params;

    const blog = req.adminId
      ? await Blog.findOne({ slug }).lean()
      : await Blog.findOneAndUpdate(
          { slug },
          { $inc: { views: 1 } },
          { new: true }
        ).lean();

    if (!blog) {
      return res.status(404).json({
        success: false,
        message: 'Blog not found',
      });
    }

    res.status(200).json({
      success: true,
      data: blog,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching blog',
      error: error.message,
    });
  }
};

const updateBlog = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid blog ID',
      });
    }

    const { title, description, content, category, tags, author, featuredImage } = req.body;

    const blog = await Blog.findById(id);

    if (!blog) {
      return res.status(404).json({
        success: false,
        message: 'Blog not found',
      });
    }

    if (title !== undefined) blog.title = title;
    if (description !== undefined) blog.description = description;
    if (content !== undefined) {
      blog.content = content;
      blog.readingTime = computeReadingTime(content);
    }
    if (category !== undefined) blog.category = category;
    if (Array.isArray(tags)) blog.tags = tags;
    if (author !== undefined) blog.author = author;
    if (featuredImage !== undefined) blog.featuredImage = featuredImage;

    await blog.save();

    res.status(200).json({
      success: true,
      message: 'Blog updated successfully',
      data: blog,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A blog with this slug already exists',
      });
    }
    res.status(500).json({
      success: false,
      message: 'Error updating blog',
      error: error.message,
    });
  }
};

const deleteBlog = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid blog ID',
      });
    }

    const blog = await Blog.findByIdAndDelete(id);

    if (!blog) {
      return res.status(404).json({
        success: false,
        message: 'Blog not found',
      });
    }

    // Clean up associated comments asynchronously without blocking response if minor
    Comment.deleteMany({ blogId: id }).catch(() => {});

    res.status(200).json({
      success: true,
      message: 'Blog deleted successfully',
      data: blog,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting blog',
      error: error.message,
    });
  }
};

module.exports = {
  createBlog,
  getAllBlogs,
  getBlogById,
  getSingleBlogBySlug,
  updateBlog,
  deleteBlog,
};
